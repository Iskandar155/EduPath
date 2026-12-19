import {useId,useRef,useState} from 'react';
import {programmeRequirements,admissionPortals,officialRequirementLink} from './studentProgramme.js';
import {requirementHighlights} from './requirementSummary.js';
import {bookNotes} from '../shared/planningText.js';
import {RequirementRule} from './EntryRequirements';
import RequirementText from './RequirementText';
import {BookOpen,ExternalLink} from 'lucide-react';
import './requirements-viewer.css';

const names={MATRICULATION:['Matrikulasi','Matriculation'],FOUNDATION:['Asasi','Foundation'],OTHER:['Kelayakan lain','Other qualifications']};
const routeName=(r,t)=>names[r]?t(...names[r]):r;
const scopeName=(r,t)=>r==='GENERAL'?t('Syarat am','General requirements'):r==='SUBJECT_SELECTION'?t('Pemilihan mata pelajaran','Subject selection'):t('Syarat khusus program','Programme-specific requirements');
const missing=t=>t('Syarat kemasukan belum tersedia dalam katalog EduPath.','Entry requirements are not available in the EduPath catalogue yet.');

export function AdditionalConditions({notes,t}) {
 const visible=notes?.filter(n=>!/^Continuation SHA256:\s*[a-f0-9]{64}$/i.test(n));
 if(!visible?.length)return null;
 return <details className="requirement-excerpt">
   <summary>{t('Nota dan syarat tambahan','Additional notes and conditions')}</summary>
   <ul>{visible.map((n,i)=><li key={i}>{n.replace(/PENDING_VERIFICATION|PENDING_REVIEW/g,
     t('memerlukan penjelasan universiti','subject to university clarification'))}</li>)}</ul>
 </details>;
}

export function RequirementRecord({requirement:r,provider,t,grouped=false,programme,sharedNotes=false}) {
 const c=r.conditions||{},source=!grouped&&officialRequirementLink(r.sourceUrl,provider);
 const heading=!grouped?scopeName(r.scope,t):
   r.scope==='GENERAL'?t('Syarat am universiti','General University Requirements'):
   r.scope==='PROGRAMME_SPECIFIC'?t('Syarat khusus program','Course-Specific Requirements'):
   r.scope==='SUBJECT_SELECTION'?scopeName(r.scope,t):t('Syarat lain','Other requirements');
 return <section className="requirement-record student-programme-condition" data-requirement-id={r.id} data-scope={r.scope}>
  <h4>{heading}{grouped&&<small> · {r.verificationStatus==='VERIFIED'?t('Rekod disahkan','Verified record'):t('Rujukan','Reference')}</small>}</h4>
  {!grouped&&c.completeness&&c.completeness!=='COMPLETE'&&<p className="requirements-summary-note">{t('Maklumat separa; semak semua syarat am dan khas dalam sumber rasmi.','Partial information; check all general and specific conditions in the official source.')}</p>}
  {c.rules?<RequirementRule rule={c.rules} compact={!grouped} t={t}/>:c.subjectGroups?.length?<div className="requirement-rule">{c.subjectGroups.map((g,i)=><div key={i} className="requirement-legacy-group"><strong>{g.operator==='ALL'?t('Bagi setiap subjek berikut','For each of these subjects'):g.operator==='ANY'?((g.minimumCount??g.count??1)>1?t(`Pilih sekurang-kurangnya ${g.minimumCount??g.count} subjek berikut`,`Choose at least ${g.minimumCount??g.count} of these subjects`):t('Pilih satu subjek berikut','Choose one of these subjects')):`${g.operator}${g.count!=null?' '+g.count:''}`}</strong>{g.operator==='ALL'&&g.minimumCount!=null&&<span> · {t('Bilangan minimum direkodkan','Recorded minimum count')}: {g.minimumCount}</span>}<ul>{g.subjects?.map((s,j)=><li key={j}>{s.name} — {t('Gred minimum','Minimum grade')} {s.minimumGrade}</li>)}</ul></div>)}</div>:!c.officialText?.trim()&&<p>{missing(t)}</p>}
  {c.officialText?.trim()&&(grouped?
    <RequirementText text={c.officialText} programme={programme} structured={!!(c.rules||c.subjectGroups?.length)} t={t}/>:
    c.rules||c.subjectGroups?.length?<details className="requirement-excerpt"><summary>{t('Petikan rasmi yang direkodkan','Recorded official excerpt')}</summary><p className="course-preserve-lines">{c.officialText}</p></details>:<p className="course-preserve-lines">{c.officialText}</p>)}
  {/* Legacy supplementary values remain accessible even alongside a rule tree. */}
  {c.minimumCGPA!=null&&<p>{t('Maklumat PNGK tambahan yang direkodkan','Additional recorded CGPA information')}: {String(c.minimumCGPA)}</p>}
  {c.muet&&<p>MUET: {typeof c.muet==='object'?JSON.stringify(c.muet):String(c.muet)}</p>}
  {c.interview&&<p>{t('Temu duga','Interview')}: {typeof c.interview==='object'?JSON.stringify(c.interview):String(c.interview)}</p>}
  {!sharedNotes&&<AdditionalConditions notes={c.additional} t={t}/>}
  <footer className="requirement-source">{source&&<a href={source} target="_blank" rel="noreferrer"><ExternalLink size={14}/>{t('Sumber rasmi','Official source')}</a>}{c.sourcePages&&<span>{t('Halaman','Pages')}: {c.sourcePages}</span>}{r.academicSession&&c.sessionBasis==='EXPLICIT_SESSION'&&<span>{t('Sesi rujukan','Reference session')}: {r.academicSession}</span>}</footer>
 </section>;
}

function RoutePanel({group,provider,t}) {
 const summary=requirementHighlights(group.requirements),facts=[...summary.cgpa,...summary.muet];
 return <>
  <div className="requirements-highlights">{facts.map((f,i)=><div key={i}><span>{f.type==='CGPA'?t('PNGK minimum','Minimum CGPA'):'MUET'} · {f.context}</span><strong>{f.type==='MUET'?t('Band ','Band '):''}{f.value}</strong></div>)}
   {!!summary.subjects.length&&<div className="requirements-subject-highlight"><span>{t('Antara subjek wajib direkodkan','Recorded mandatory subject highlights')}</span><strong>{summary.subjects.slice(0,3).map(s=>`${s.subject} (${s.qualification} · ${s.minimum})`).join('; ')}</strong>{summary.subjects.length>3&&<small>+{summary.subjects.length-3} {t('lagi dalam syarat penuh','more in full conditions')}</small>}</div>}
  </div>
  <p className="requirements-summary-note">{facts.length||summary.subjects.length?t('Sorotan sahaja. Semua pilihan, pengecualian dan syarat tambahan tersedia di bawah.','Highlights only. All alternatives, exceptions and additional conditions are available below.'):t('Syarat laluan ini mengandungi pilihan atau maklumat yang perlu dibaca bersama. Buka syarat penuh.','This route has alternatives or conditions that need to be read together. Open the full conditions.')}</p>
  <details className="requirements-full"><summary><BookOpen size={16}/>{t('Lihat Syarat Penuh','View Full Conditions')} <span>{group.requirements.length} {t('bahagian','sections')}</span></summary>
   {group.requirements.map((r,i)=><RequirementRecord key={r.id??i} requirement={r} provider={provider} t={t}/>)}
   {!group.requirements.some(r=>r.scope==='PROGRAMME_SPECIFIC')&&<p className="requirements-summary-note">{t('Syarat khusus program belum tersedia.','Programme-specific requirements are not available yet.')}</p>}
  </details>
 </>;
}

export default function ProgrammeRequirementsViewer({course,t=(bm,en)=>en}) {
 const groups=programmeRequirements(course),uid=useId(),buttons=useRef([]),[selected,setSelected]=useState(null);
 const active=groups.some(g=>g.route===selected)?selected:groups[0]?.route;
 const provider=course?.programme?.provider?.code||course?.programme?.university?.universityCode;
 const ownKeys=new Set((course?.requirements||[]).map(r=>`${r.qualificationRoute}:${r.scope}`));
 const related=(course?.relatedOfferings||[]).map(r=>({...r,requirements:(r.requirements||[]).filter(q=>!ownKeys.has(`${q.qualificationRoute}:${q.scope}`))})).filter(r=>r.requirements.length);
 function keydown(event,index){let next;if(event.key==='ArrowRight')next=(index+1)%groups.length;else if(event.key==='ArrowLeft')next=(index-1+groups.length)%groups.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=groups.length-1;else return;event.preventDefault();setSelected(groups[next].route);buttons.current[next]?.focus();}
 return <div className="programme-requirements-viewer" data-requirements-viewer>
  {!groups.length?<p>{bookNotes(course?.admission?.reference,t).length
    ?t('Rujuk nota sumber di atas. Tiada rekod laluan tambahan.','See the source notes above. No additional route records.')
    :missing(t)} {admissionPortals[provider]&&<a href={admissionPortals[provider]} target="_blank" rel="noreferrer">{t('Portal kemasukan rasmi','Official admission portal')}</a>}</p>:<>
   <p className="requirements-route-label">{t('Terokai laluan kelayakan','Explore a qualification route')}</p>
   <div className="requirements-route-tabs" role="tablist" aria-label={t('Laluan kelayakan','Qualification routes')}>{groups.map((g,i)=><button type="button" role="tab" key={g.route} id={`${uid}-tab-${i}`} aria-controls={`${uid}-panel-${i}`} aria-selected={active===g.route} tabIndex={active===g.route?0:-1} ref={el=>buttons.current[i]=el} onKeyDown={e=>keydown(e,i)} onClick={()=>setSelected(g.route)}>{routeName(g.route,t)}</button>)}</div>
   {groups.map((g,i)=>active===g.route&&<div role="tabpanel" tabIndex={0} id={`${uid}-panel-${i}`} aria-labelledby={`${uid}-tab-${i}`} data-qualification-route={g.route} key={g.route}><RoutePanel group={g} provider={provider} t={t}/></div>)}
  </>}
  {!!related.length&&<details className="requirements-related"><summary>{t('Syarat pada penawaran berkaitan','Requirements on related offerings')}</summary><p>{t('Rujukan berasingan, bukan syarat yang digabungkan untuk penawaran ini.','Separate references, not merged conditions for this offering.')}</p>{related.map(r=><section data-requirement-reference={r.offeringId} key={r.offeringId}><h4>{[r.academicSession,r.campus,r.studyMode].filter(Boolean).join(' · ')||t('Penawaran tanpa sesi khusus','Offering without a specified session')}</h4><ProgrammeRequirementsViewer course={{...course,admission:null,id:r.offeringId,requirements:r.requirements,relatedOfferings:[]}} t={t}/></section>)}</details>}
 </div>;
}
