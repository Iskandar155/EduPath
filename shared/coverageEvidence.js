// These are sourced guidance links, not admission, publication or ML approvals.
import evidence from './coverageEvidence.json' with {type:'json'};
export const additions=evidence.mappings.filter(r=>r.field);
export const revision=evidence.revision;
export function evidenceFor(p){
  const ref=evidence.mappings.find(r=>r.id===p?.id);
  if(!ref||ref.name!==p.name||ref.officialCode!==p.officialCode||ref.level!==p.level||
     ref.provider!==(p.provider?.code||p.university?.universityCode)||
     (p.university?.universityCode && p.university.universityCode!==ref.provider)||
     (p.fieldOfStudy!==undefined&&p.fieldOfStudy!==ref.fieldOfStudy))return null;
  return ref;
}

// A single undated reference, never an intake confirmation or new provider.
// Do not transfer to another offering or replace a stored campus (even a clear).
export function campusReference(o){
  if(o?.id!==475||o.programmeId!==524||o.programme?.id!==524||
    o.identityKey!=='564c3a969ac2fd67e67ea4b4db29d673e3b029708c2be3acccfb4111a4ae7d94'||
    o.source?.contentHash!=='362e79f8c201cf11a9573e091c782ee6de57f1c68aff128f6a65014f3f62b042'||
    o.academicSession!==null||o.studyMode!==null||o.campus!=null||
    Object.hasOwn(o.programme.catalogueMetadata?.offeringDetails?.[o.identityKey]||{},'campus'))return null;
  const ref=evidenceFor(o.programme);
  return ref?{value:'UiTM Kelantan (Machang) · joint programme with UMK',
    provenance:{sourceUrl:ref.sources[0],sourceTitle:'UiTM FSKM CS291 – Programme Description',
      sessionBasis:'UNDATED_OFFICIAL_POLICY',status:'PENDING_VERIFICATION',revision}}:null;
}
