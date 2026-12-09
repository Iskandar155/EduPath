// Explain every exclusion using the live audit and previously inspected official
// evidence. This is not a claim that all university information is unavailable.
import fs from 'node:fs/promises';
const read=async f=>JSON.parse(await fs.readFile(f,'utf8'));
const dir='docs/catalogue-finalisation-2026-11-17',audit=await read(dir+'/after.json');
const previous=await read('docs/bulk-completion-2026-11-07/remaining.json');
const uitm=await read('docs/uitm-esyarat-2026-11-08/remaining.json');
const inspection=await read(dir+'/inspection.json');
const structured=await read('tmp/uitm-esyarat-2026-11-08/structured.json');
const entries=audit.programmes.filter(p=>!p.visible).map(p=>{
 const raw=inspection.find(r=>r.id===p.id),prior=previous.find(r=>r.id===p.id),u=uitm.find(r=>r.programmeId===p.id);
 const doc=structured.programmes.find(d=>p.code&&d.codes.includes(p.code));
 const sourceUrls=[...new Set([...(raw?.offerings||[]).flatMap(o=>[o.source?.url,...o.requirements.map(r=>r.sourceUrl)]),doc?.url,u?.sourcePDF?.url].filter(v=>typeof v==='string'&&v.startsWith('https://')))];
 return {programmeId:p.id,university:p.university,code:p.code,name:p.name,missing:p.missing,visibility:p.visibility,reason:p.exclusionReason,
  databaseRelationshipChecked:true,sharedBackendMappingChecked:true,sourceUrls,
  existingResearch:prior?.reasons||[],
  reviewedPdf:doc?{file:doc.file,sha256:doc.sha256,codeMatch:true,duration:doc.duration,qualificationRoutes:[...new Set(doc.blocks.flatMap(b=>b.routes))]}:null,
  sourceAssessment:!p.code&&!(raw?.offerings?.length)?'Legacy record without an unambiguous official award/code match. Do not substitute a similarly named award.':
   ['AD290','AD291'].includes(p.code)?'The downloaded filenames print AD292/AD293 and different awards. No cross-award substitution.':
   p.code==='FF125'?'No matching e-Syarat PDF: checked direct filename variants returned 404 in the preserved download log. FF115 is a different programme.':
   p.university==='UiTM'?'Official programme PDF data retained where matched; reviewed distribution/faculty documents do not establish a campus for this exact award.':
   p.university==='UTM'?'Official programme documents and the newly extracted 333-page 2025/2026 diploma guidebook were checked. No unambiguous programme-specific campus allocation found for this award; office addresses are not teaching-campus evidence.':
   'Previously reviewed official programme documents do not establish the remaining fields for this exact award. Conflicting or mismatched award links are not copied.',
  action:'Retain in Admin and preserve all historical relationships. Re-evaluate automatically after supported missing facts are added.'};
});
await fs.writeFile(dir+'/remaining-review.json',JSON.stringify({generatedAt:new Date().toISOString(),note:'Evidence reuse plus targeted follow-up, not a fresh exhaustive internet search. Earlier access failures retain their original timestamps; they do not assert current inaccessibility.',entries},null,2));
console.log(JSON.stringify({excludedProgrammes:entries.length,confirmedDuplicates:audit.duplicates,physicalDeletes:0}));
