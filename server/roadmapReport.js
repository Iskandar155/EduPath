import { fieldName } from '../shared/roadmap.js';
import { recordedQualificationRoutes, qualificationRouteName, recordedCareerExamples } from '../shared/courseRoadmapPresentation.js';
import { preparationEvidence } from '../src/coursePreparation.js';

export function writeCourseRoadmapReport(doc, s) {
 const line = v => { doc.fillColor?.('#243447'); doc.fontSize(10).text(String(v).replace(/[–—−]/g, '-'), { lineGap: 2 }); };
 const heading = value => {
  if (doc.y > 660) doc.addPage?.();
  doc.moveDown?.(.6); doc.fillColor?.('#1d64a6'); doc.fontSize(14).text(value); doc.moveDown?.(.3);
 };
 line('Course-anchored educational planning. Form 3 results do not establish admission eligibility.');
 if(s.experimentalRanking) {
  line('Selected using opt-in experimental Decision Tree preview. Synthetic provisional labels; draft mappings; not validated educational suitability.');
  line(s.experimentalRanking.selectedOfferingHasPrediction ? 'A provisional prediction was recorded for this exact offering.' : 'Exploration choice: no prediction applies to this exact offering.');
 }
 line('Programme ID: '+s.programme.programmeId+' / Offering ID: '+s.offering.offeringId);
 line(s.programme.name+' / '+s.programme.university.name+' / '+(s.programme.officialCode||'Code unavailable'));
 line('Destination: '+s.programme.level);
 for(const key of ['campus','studyMode','duration']) line(key+': '+(s.offering.facts[key]||'Unavailable'));
 line('Reference session: '+(s.offering.academicSession||'Unspecified')+'; not current-intake confirmation.');
 heading('Stage 1 - Form 3 Academic Results');
 line('Form 3 results (not SPM grades):');
 if(!s.academicEvidence.results.length)line('No Form 3 results recorded in this snapshot.');
 for(const r of s.academicEvidence.results)line(r.subjectName+': '+(r.grade||'Unavailable'));
 heading('Stage 2 - Form 4 and Form 5 Preparation');
 line('Form 4/5 preparation: discuss subject choices with your school using the conditions below. Alternatives are not all compulsory.');
 const subjects = [...new Set(preparationEvidence(s.offering, s.programme.university.code, s.programme.officialCode).flatMap(r => r.subjects))];
 line(subjects.length ? 'Subjects mentioned in source-backed SPM conditions, including alternatives: '+subjects.join(', ') : 'Structured, source-backed SPM subject information is unavailable. Read the full reference conditions and discuss subject choices with your school.');
 heading('Stage 3 - Future SPM Targets');
 line('SPM is a future qualification. Read the complete requirements in the appendix; ALL, ANY and AT_LEAST groups and alternative routes remain separate. No Form 3 admission decision is made.');
 heading('Stage 4 - Post-SPM Options');
 line('Recorded post-SPM qualification routes (alternative options to explore):');
 const routes = recordedQualificationRoutes(s.offering, s.programme.university.code, s.programme.officialCode);
 if(!routes.length)line('No source-matched qualification routes recorded in this snapshot.');
 for(const r of routes)line(qualificationRouteName(r.route,(_bm,en)=>en)+' / '+(r.fullyVerified?'Reference verified in catalogue':'Partial or not fully verified reference')+'; see the complete route conditions in the appendix.');
 line('These are qualification types, not documented connections from particular programmes. Admission, progression and credit transfer are not guaranteed.');
 line('Documented conditional post-SPM connections (not guaranteed progression):');
 if(!s.pathways.length)line('No documented programme-specific connection available.');
 for(const p of s.pathways){line(p.name+' / offering '+p.offeringId+' / '+p.course.facts.campus);line(p.connection.conditions.officialText||p.connection.conditions.description||p.connection.conditions.note||'Full connection conditions unavailable.');line(p.connection.sourceUrl);}
 heading('Stage 5 - Selected Course and Campus');
 line(s.programme.name+' / '+(s.programme.officialCode||'Code unavailable'));
 line('Programme ID: '+s.programme.programmeId+' / Offering ID: '+s.offering.offeringId);
 for(const key of ['campus','studyMode','duration'])line(key+': '+(s.offering.facts[key]||'Unavailable'));
 heading('Stage 6 - Future Careers');
 const careers=recordedCareerExamples(s);
 if(!careers.length)line('No sourced course-specific career information recorded. Consult the official programme description or a counsellor.');
 else line('Examples from recorded course references; not an employment guarantee.');
 for(const c of careers){line(c.name);line(c.sourceUrl);}
 // Full original references follow the six-stage overview, without mutating
 // stored snapshots or interpreting prose as new compulsory subject rules.
 doc.addPage?.(); heading('Appendix - Full Recorded Requirements');
 const requirements = offering => {
  if(!offering.requirements.length)line('No requirements recorded for this offering.');
  for(const r of offering.requirements){
   heading('Alternative qualification route: '+r.qualificationRoute+' / '+r.verificationStatus);
   for(const v of ruleText(r.conditions?.rules))line(v);
   if(!r.conditions?.rules && r.conditions?.subjectGroups?.length)line('Recorded legacy subject groups: '+JSON.stringify(r.conditions.subjectGroups));
   if(r.conditions?.officialText)line(r.conditions.officialText);
   for(const note of r.conditions?.additional||[])if(!/^Continuation SHA256:/.test(note))line(note);
   line(r.sourceUrl||'Source URL unavailable.');
  }
 };
 requirements(s.offering);
 for(const p of s.pathways){heading(p.name+' / offering '+p.offeringId);requirements(p.course);}
}

// Reuses the existing authenticated PDF endpoint and its document/font setup.
// Full AND/OR groups are retained as indented text; never flatten alternatives
// into a list of mandatory grades.
function ruleText(rule,depth=0) {
 if(!rule)return [];
 const prefix='  '.repeat(depth);
 if(rule.children)return [prefix+(rule.label?rule.label+': ':'')+(rule.type==='ALL'?'All of:':rule.type==='ANY'?'One of:':`At least ${rule.count} of:`),...rule.children.flatMap(r=>ruleText(r,depth+1))];
 const text=rule.type==='GRADE'?`${rule.qualification} ${rule.subject}: minimum ${rule.minimum}`:
  rule.type==='CGPA'?`${rule.qualification}: minimum CGPA ${rule.minimum}`:
  rule.type==='MUET'?`MUET ${rule.scale}: ${rule.minimum}`:
  ['CREDITS','SUBJECT_COUNT'].includes(rule.type)?`${rule.qualification}: ${rule.count} subjects at ${rule.minimum}${rule.exclude?.length?' excluding '+rule.exclude.join(', '):''}`:
  rule.type==='QUALIFICATION'?`Qualification: ${rule.value}`:rule.text||'';
 return [prefix+text];
}
export function writeRoadmapReport(doc,snapshot) {
 const line=value=>doc.fontSize(10).fillColor('#243447').text(String(value).replace(/[–—−]/g,'-'),{lineGap:2});
 const heading=value=>{if(doc.y>680)doc.addPage();doc.moveDown().fontSize(14).fillColor('#1d64a6').text(value);doc.moveDown(.4);};
 line('Educational planning only. Form 3 is not SPM or a pre-university qualification. No admission probability is calculated.');
 line('Model: '+snapshot.prediction.version+' - predefined decision tree, not a trained ML model.');
 heading('Saved Form 3 results');
 for(const row of snapshot.academics)line(`${row.subject.name}: ${row.grade}`);
 for(const plan of [snapshot.recommended,snapshot.interest].filter(Boolean)) {
  doc.addPage();heading((plan.mode==='RECOMMENDED'?'Academic recommendation: ':'My interest: ')+fieldName(plan.field,'en'));
  heading('Form 4 and Form 5 - suggested school packages');
  line('Availability and placement depend on the school. No national grade cutoff is asserted.');
  for(const p of plan.packages){line(p.name);line(p.subjects.join(', '));}
  heading('SPM - future qualification milestone');line('Work towards the programme conditions below. Alternative groups remain alternatives, not universal compulsory subjects.');
  for(const [title,options] of [['Post-SPM alternatives',plan.postSpm],['Bachelor degree destinations',plan.degrees]]) {
   heading(title);
   if(!options.length)line('No complete relevant options in the catalogue.');
   for(const o of options){heading(o.name);line(o.providerName);line((o.national?'Provider: ':'Campus: ')+(o.national?o.providerName:o.course.facts.campus));line('Duration: '+o.course.facts.duration);
    line('Recorded qualification routes: '+o.acceptedRoutes.join(', '));
    for(const r of o.course.requirements){heading(r.qualificationRoute+' - '+r.scope);for(const value of ruleText(r.conditions.rules))line(value);
     if(r.conditions.officialText)line(r.conditions.officialText);
     for(const note of r.conditions.additional||[])if(!/^Continuation SHA256:/.test(note))line(note);
     line('Source: '+r.sourceUrl);}
   }
  }
  heading('Future careers');line(plan.careers.map(c=>c.name).join(', ')||'No career information recorded for these programmes.');
  line('Employment is not guaranteed; professional licensing requirements must be checked separately.');
  heading('Documented programme connections');
  if(!plan.connections.length)line('No documented programme-specific connections. Accepted qualification types are not guarantees for a particular Diploma or Foundation.');
  for(const e of plan.connections)line(`${e.from} -> ${e.to}: ${e.conditions.officialText||e.conditions.description||e.conditions.note} (${e.sourceUrl})`);
 }
 if(snapshot.comparison){heading('Comparison');line('Shared subjects: '+(snapshot.comparison.sharedSubjects.join(', ')||'None among top options'));line('Additional interest subjects: '+(snapshot.comparison.extraInterestSubjects.join(', ')||'None among top options'));line('Shared qualification types: '+(snapshot.comparison.sharedRoutes.join(', ')||'None among top options'));}
}
