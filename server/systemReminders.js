import {createHash} from 'node:crypto';
import {GRADES} from '../shared/academics.js';
import {V2_VERSION} from '../shared/assessmentV2.js';
import {systemReminders} from '../shared/systemReminders.js';
import {completedAssessmentWhere} from './studentDashboard.js';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Compare academic content, not save timestamps or changes in record ordering.
export function gradeSignature(rows){
  if(!Array.isArray(rows))return null;
  const pairs=rows.map(row=>[row?.subject?.code??row?.subjectCode??row?.code,row?.grade]);
  if(pairs.some(([code,grade])=>typeof code!=='string'||!code.trim()||!GRADES.includes(grade))||
    new Set(pairs.map(([code])=>code)).size!==pairs.length)return null;
  return digest(pairs.sort(([a],[b])=>a.localeCompare(b)));
}

export function conditions({rows,assessment,roadmap}){
  const active={};
  const grades=gradeSignature(rows);
  if(!assessment)active.CAREER_ASSESSMENT=V2_VERSION;
  // Dashboard academic milestone. Personal demographics are not academic prerequisites.
  if(grades&&rows.length<3)active.ACADEMIC_PROFILE='results';
  if(assessment&&!roadmap)active.GENERATE_ROADMAP=String(assessment.id);
  if(roadmap?.grades&&grades&&grades!==roadmap.grades)
    active.REVIEW_ROADMAP=digest([roadmap.version,grades]);
  return active;
}

async function roadmapEvidence(tx,userId,previous,generated){
  // Exclude historical assessment-only recommendations. Don't load the full PDF/catalogue snapshot.
  // MySQL can include the JSON predicate column in filesort even when not
  // projected. Compare only scalar keys, as in recommendationQueries.js.
  const keys=await tx.$queryRaw`SELECT id,createdAt FROM Recommendation WHERE userId=${userId}
    AND JSON_CONTAINS_PATH(decisionTrace,'one','$.unifiedRoadmap','$.courseRoadmap','$.roadmapSnapshot')`;
  const saved=keys.reduce((best,row)=>!best || row.createdAt>best.createdAt ||
    (+row.createdAt===+best.createdAt && row.id>best.id) ? row : best,null);
  const savedId=saved?.id??null;
  if(generated)return {savedId,version:generated.revision,grades:gradeSignature(generated.academicEvidence.results)};
  if(previous&&previous.savedId===savedId)return previous;
  if(!saved)return null;
  const [data]=await tx.$queryRaw`SELECT JSON_EXTRACT(decisionTrace,'$.inputSnapshot.academicResults') AS grades
    FROM Recommendation WHERE id=${savedId} AND userId=${userId}`;
  return {savedId,version:'saved:'+savedId,grades:gradeSignature(data?.grades)};
}

export async function syncSystemReminders(db,userId,generated,{poll=false}={}){
  await db.$transaction(async tx=>{
    // Same lock order as course saves. One evaluation at a time per owner, even across tabs/processes.
    // A roadmap save can outlast the polling transaction. Read committed inbox
    // data now and reconcile on the post-save refresh or next poll instead.
    const owner=poll
      ? await tx.$queryRaw`SELECT id FROM User WHERE id=${userId} AND role='STUDENT' AND status='ACTIVE' FOR UPDATE SKIP LOCKED`
      : await tx.$queryRaw`SELECT id FROM User WHERE id=${userId} AND role='STUDENT' AND status='ACTIVE' FOR UPDATE`;
    if(!owner.length)return;
    const user=await tx.user.findUniqueOrThrow({where:{id:userId},select:{reminderState:true,updatedAt:true}});
    const past=user.reminderState??{};
    const roadmap=await roadmapEvidence(tx,userId,past.roadmap,generated);
    const rows=await tx.academicResult.findMany({where:{userId},select:{grade:true,subject:{select:{code:true}}}});
    const assessment=await tx.assessmentAttempt.findFirst({where:{userId,...completedAssessmentWhere()},
      select:{id:true},orderBy:[{completedAt:'desc'},{id:'desc'}]});
    const active=conditions({rows,assessment,roadmap});
    const pending={};
    let sequence=past.sequence??0;
    const now=new Date();
    for(const [type,event] of Object.entries(active)){
      const last=past.pending?.[type];
      if(last?.event===event){
        pending[type]=last; // Keep manual completion and snooze even while the condition holds.
        continue;
      }
      const systemKey=type+':'+(++sequence)+':'+digest(event);
      pending[type]={event,systemKey};
      const {title,description,category}=systemReminders[type];
      await tx.reminder.create({data:{userId,systemKey,category,title:title[1],description:description[1],dueAt:now}});
    }
    const obsolete=Object.entries(past.pending??{}).filter(([key,value])=>pending[key]!==value).map(([,v])=>v.systemKey);
    if(obsolete.length){
      const where={userId,systemKey:{in:obsolete}};
      await tx.reminder.updateMany({where:{...where,completedAt:null},data:{completedAt:now}});
      await tx.reminderNotification.updateMany({where:{reminder:where,readAt:null},data:{readAt:now}});
    }
    if(sequence!==past.sequence||obsolete.length||roadmap!==past.roadmap){
      await tx.user.update({where:{id:userId},data:{reminderState:{...past,sequence,roadmap,pending},updatedAt:user.updatedAt}});
    }
  });
}
