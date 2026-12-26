import {offeringInclude} from './catalogue.js';
import {referenceOfferingWhere,referenceProgrammeWhere,legacyReference} from './catalogueVisibility.js';
import {discoverable} from './recommendationEvidence.js';
import {studentProgrammeAllowed} from '../shared/studentScope.js';
import {POST_SPM_LEVELS} from '../shared/roadmap.js';
import {publicCourse} from './courseDetails.js';

function target(key){
  const match=/^(programme|offering|pathway)-([1-9]\d{0,9})$/.exec(key);
  if(match && Number(match[2])<=2147483647)return {[match[1]+'Id']:Number(match[2])};
  if(key.startsWith('level-') && POST_SPM_LEVELS.includes(key.slice(6)))return {level:key.slice(6)};
  throw Object.assign(new Error('Invalid bookmark target.'),{status:422});
}

// Resolve against the live student catalogue on both save and read. Never expose
// unpublished records or silently substitute a different campus or study mode.
async function resolve(db,rows,studentPathways){
  const ids=field=>rows.map(r=>r[field]).filter(Boolean);
  const offerings=ids('offeringId'),programmes=ids('programmeId');
  const [courses,legacy,paths]=await Promise.all([
    offerings.length?db.programmeOffering.findMany({where:{...referenceOfferingWhere,id:{in:offerings}},include:offeringInclude}):[],
    programmes.length?db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,id:{in:programmes},offerings:{none:{}}},include:{provider:true,university:true}}):[],
    rows.some(r=>r.pathwayId||r.level)?studentPathways(db):[]
  ]);
  const visible=new Map(paths.map(pathway=>[pathway.bookmarkKey,{pathway}]));
  for(const o of [...courses,...legacy.map(legacyReference)]){
    if(!discoverable(o)||!studentProgrammeAllowed(o.programme)||!o.programme.university)continue;
    const {id,programme,facts,academicSession}=publicCourse(o);
    const {name,officialCode,level,university}=programme;
    visible.set(typeof id==='number'?'offering-'+id:id,{
      course:{id,name,officialCode,level,code:university.universityCode,academicSession,
        facts:{campus:facts.campus,duration:facts.duration,studyMode:facts.studyMode}}
    });
  }
  return rows.flatMap(r=>{
    const key=r.offeringId?'offering-'+r.offeringId:r.programmeId?'programme-'+r.programmeId:
      r.pathwayId?'pathway-'+r.pathwayId:'level-'+r.level;
    return visible.has(key)?[{key,createdAt:r.createdAt,...visible.get(key)}]:[];
  });
}

export function registerBookmarks(app,db,guards,asyncRoute,studentPathways){
  const base='/api/student/bookmarks';
  app.get(base,...guards,asyncRoute(async(req,res)=>{
    const rows=await db.studentBookmark.findMany({where:{userId:req.user.id},orderBy:[{createdAt:'desc'},{id:'desc'}]});
    res.set('Cache-Control','private, no-store').json({bookmarks:await resolve(db,rows,studentPathways)});
  }));
  app.put(base+'/:key',...guards,asyncRoute(async(req,res)=>{
    const row={userId:req.user.id,...target(req.params.key)};
    if(!(await resolve(db,[row],studentPathways)).length)return res.status(404).json({message:'Bookmark target unavailable.'});
    try{await db.studentBookmark.create({data:row});}
    catch(e){if(e.code!=='P2002')throw e;}
    res.json({favorite:true});
  }));
  app.delete(base+'/:key',...guards,asyncRoute(async(req,res)=>{
    await db.studentBookmark.deleteMany({where:{userId:req.user.id,...target(req.params.key)}});
    res.json({favorite:false});
  }));
}
