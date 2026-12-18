import {admissionLabel,admissionRecords,bookNotes} from '../shared/planningText.js';
import {qualificationRouteName} from '../shared/courseRoadmapPresentation.js';
import {RequirementRecord} from './ProgrammeRequirementsViewer';

export function AdmissionStatus({review,t}){
  return <small data-admission={review?.status||'NOT_VERIFIED'}>{review?.status==='PARTIALLY_VERIFIED'?admissionLabel(review,t):
      review?.status==='VERIFIED'?t('Syarat disahkan.','Requirements verified.'):
      t('Syarat kemasukan belum disahkan.','Requirements not yet verified.')}</small>;
}

export function AdmissionNote({review,t,expanded=false}){
  const notes=bookNotes(review?.reference,t);
  const title=t('Nota syarat dan sumber rasmi','Entry notes and official sources');
  const content=notes.map(({label,url},i)=><p key={i}>{url?<a href={url} target="_blank" rel="noreferrer">{label}</a>:label}</p>);
  return <>
    <AdmissionStatus review={review} t={t}/>
    {notes.length>0&&(expanded?<><h4>{title}</h4>{content}</>:<details><summary>{title}</summary>{content}</details>)}
  </>;
}

// Read only the selected site's evidence, including on frozen historical plans.
export function admissionFor({offering,provider,officialCode,route}){
  // A degree linked from a route supplies only that route's recorded clauses,
  // never the entire degree review or admission rules for the general route.
  const siteReview=offering.planning?.admission??offering.admission;
  const review=route&&siteReview?.status!=='NOT_VERIFIED'?null:siteReview;
  const records=admissionRecords(offering,provider,officialCode).filter(r=>!route||
    (r.qualificationRoute===route.level&&route.reference.requirementIds?.includes(r.id)));
  return {review,records};
}

export function AdmissionEvidence({offering,provider,officialCode,route,t}){
  const {review,records}=admissionFor({offering,provider,officialCode,route});
  return <section className="cp-requirements">
    <h3>{t('Syarat kemasukan','Admission requirements')}</h3>
    {(review||!records.length)&&<AdmissionNote review={review} expanded t={t}/>}
    {review?.status==='PARTIALLY_VERIFIED'&&<p>{t('Semak syarat am dan khas bagi laluan, kampus, mod dan sesi anda dalam sumber rasmi.',
      'Check the official source for remaining general and specific conditions for your route, campus, mode and session.')}</p>}
    <p>{t('Laluan berikut ialah pilihan berasingan. Gred Tingkatan 3 tidak menentukan kelayakan masuk.',
      'Routes are alternatives. Form 3 grades do not determine admission eligibility.')}</p>
    {records.map(r=><div key={r.id} data-requirement-route={r.qualificationRoute}>
      <h4>{qualificationRouteName(r.qualificationRoute,t)} · {r.verificationStatus==='VERIFIED'?t('Rekod disahkan','Verified record'):t('Rujukan','Reference')}</h4>
      <RequirementRecord requirement={r} provider={provider} t={t}/>
    </div>)}
    {!records.length&&!bookNotes(review?.reference,t).length&&<p>{t('Tiada syarat bersumber untuk penawaran ini.','No sourced conditions recorded for this offering.')}</p>}
  </section>;
}
