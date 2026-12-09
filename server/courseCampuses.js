// Programme-level campus references are not an allocation for a particular intake.
// Call only with references already filtered through the student visibility policy.
export function withRelatedCampuses(courses) {
  const byProgramme=new Map(),references=new Map();
  for(const c of courses){
    const related=references.get(c.programmeId)||[];
    related.push({offeringId:c.id,academicSession:c.academicSession??null,campus:c.facts?.campus??null,studyMode:c.facts?.studyMode??null,duration:c.facts?.duration??null,requirements:c.requirements||[]});
    references.set(c.programmeId,related);
    if(!c.facts?.campus)continue;
    const rows=byProgramme.get(c.programmeId)||[];
    rows.push({name:c.facts.campus,offeringId:c.id,academicSession:c.academicSession??null,studyMode:c.facts?.studyMode??null,
      sourceUrl:c.provenance?.campus?.sourceUrl||c.source?.url||null});
    byProgramme.set(c.programmeId,rows);
  }
  for(const rows of byProgramme.values())rows.sort((a,b)=>a.name.localeCompare(b.name)||String(a.offeringId).localeCompare(String(b.offeringId)));
  for(const rows of references.values())rows.sort((a,b)=>String(a.offeringId).localeCompare(String(b.offeringId)));
  return courses.map(c=>({...c,campuses:byProgramme.get(c.programmeId)||[],
    // Separate educational references, never inherited eligibility inputs.
    relatedOfferings:(references.get(c.programmeId)||[]).filter(r=>r.offeringId!==c.id&&(r.duration||r.requirements.length))}));
}
