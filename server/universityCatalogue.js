import { offeringInclude } from './catalogue.js';
import {discoverable} from './recommendationEvidence.js';
import {catalogueFacts,displayRequirements,programmeCompleteness} from '../shared/catalogueCompleteness.js';
import { isReferenceVisible, referenceProgrammeWhere, legacyReference } from './catalogueVisibility.js';
import {studentProgrammeAllowed,programmeSubfield} from '../shared/studentScope.js';

// University and favourites summaries share the educational visibility policy.
export async function publishedUniversities(db, universities) {
  if (!universities.length) return [];
  const rows = await db.programmeOffering.findMany({
    where: { programme: { universityId: { in: universities.map(u=>u.id) } } }, include: offeringInclude
  });
  const legacy=await db.degreeProgramme.findMany({where:{...referenceProgrammeWhere,universityId:{in:universities.map(u=>u.id)},offerings:{none:{}}},include:{university:true,provider:true}});
  rows.push(...legacy.map(legacyReference));
  return universities.map(university => {
    const offerings = rows.filter(o=>o.programme.universityId===university.id && discoverable(o)&&studentProgrammeAllowed(o.programme));
    const programmes = [...new Map(offerings.map(o=>{const p=o.programme,f=catalogueFacts(o);return [p.id, {
      id:p.id, name:p.name, scopeField:programmeSubfield(p), nameBm:p.nameBm, nameEn:p.nameEn, officialCode:p.officialCode,
      programmeCode:p.programmeCode, level:p.level, faculty:p.faculty, fieldOfStudy:p.fieldOfStudy,
      offeringId:o.id,campus:f.campus,duration:f.duration,requirements:displayRequirements(o),completeness:programmeCompleteness(o),careers:p.careers, status:p.status
    }];})).values()];
    // Old count aliases remain for clients saved before the scope change.
    return { ...university, programmes, careerOpportunities:[...new Set(programmes.flatMap(p=>Array.isArray(p.careers)?p.careers:[]))], programmeCount:programmes.length, offeringCount:offerings.length,
      approvedProgrammeCount:programmes.length, approvedOfferingCount:offerings.length };
  });
}
