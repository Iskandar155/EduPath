import {useState} from 'react';
import {ArrowLeft,GraduationCap,ClipboardCheck,ExternalLink,CalendarDays,MapPin,Landmark,FileText,CheckCircle2,BookOpen} from 'lucide-react';
import {UniversityLogo} from './UniversityMedia';
import {programmeDuration,programmeRequirements,officialRequirementLink,admissionPortals} from './studentProgramme';
import {courseLevel} from './CourseDetails';
import {AdmissionNote,AdmissionStatus} from './AdmissionNote';
import {qualificationRouteName} from '../shared/courseRoadmapPresentation';
import ProgrammeRequirementsViewer,{RequirementRecord,AdditionalConditions} from './ProgrammeRequirementsViewer';

function Official({url,children}){
 return url?<a href={url} className="ux-gold" target="_blank" rel="noreferrer"><ExternalLink/>{children}</a>:null;
}

function Requirements({course,provider,t}){
 const groups=programmeRequirements(course);
 const [route,setRoute]=useState(groups[0]?.route);
 const rows=groups.find(g=>g.route===route)?.requirements||[];
 const notes=[...new Set(rows.flatMap(r=>r.conditions?.additional||[]).filter(n=>!/^Continuation SHA256:/i.test(n)))];
 const specific=rows.filter(r=>r.scope==='PROGRAMME_SPECIFIC');
 const general=rows.filter(r=>r.scope==='GENERAL');
 const other=rows.filter(r=>!['PROGRAMME_SPECIFIC','GENERAL'].includes(r.scope));
 function panel(Icon,title,records,missing,extra=false){
  const available=records.length>0||(extra&&notes.length>0);
  return <section className="ux-condition">
   <h3><Icon/>{title}{!available&&<small>{t('Belum disahkan','Not verified')}</small>}</h3>
   <div>{!available&&<p>{missing}</p>}
    {records.map(r=><div key={r.id}>
     <RequirementRecord requirement={r} provider={provider} programme={course.programme} t={t} grouped sharedNotes/>
     {officialRequirementLink(r.sourceUrl,provider)&&<a href={r.sourceUrl} target="_blank" rel="noreferrer">{t('Sumber rasmi','Official source')} <ExternalLink/></a>}
    </div>)}
    {extra&&<AdditionalConditions notes={notes} t={t}/>}
   </div>
  </section>;
 }
 return <section className="ux-box ux-requirements">
  <h2><ClipboardCheck/>{t('Syarat Kemasukan','Admission Requirements')}<span className="ux-status"><AdmissionStatus review={course.admission} t={t}/></span></h2>
  {groups.length>0&&<div className="ux-tabs" role="group" aria-label={t('Laluan kelayakan','Qualification pathways')}>
   {groups.map(g=><button key={g.route} aria-pressed={g.route===route} onClick={()=>setRoute(g.route)}>
    {g.route===route?<CheckCircle2/>:<GraduationCap/>}{qualificationRouteName(g.route,t)}
   </button>)}
  </div>}
  <div className="ux-panels" key={route} data-qualification-route={route}>
   {panel(BookOpen,t('Syarat Khusus Program','Programme-Specific Requirements'),specific,t('Syarat khusus program ini belum disahkan melalui sumber rasmi.','Course-specific requirements have not yet been verified using official sources.'))}
   <div>
    {panel(Landmark,t('Syarat Am Universiti','General University Requirements'),general,t('Rujuk laman rasmi universiti untuk syarat am terkini.','Refer to the official university website for current general requirements.'))}
    {panel(FileText,t('Syarat Tambahan','Additional Conditions'),other,t('Tiada syarat tambahan disahkan untuk dipaparkan.','No verified additional conditions available.'),true)}
   </div>
  </div>
  {course.admission?.reference&&<AdmissionNote review={course.admission} expanded t={t}/>}
  {course.unverifiedRequirements>0&&<p>{t('Sebahagian syarat masih memerlukan pengesahan.','Some conditions still require verification.')}</p>}
 </section>;
}

import {BookmarkButton,courseKey} from './BookmarkButton';
export default function UniversityProgramme({course,asset,back,t,bookmarks}){
 const {programme:p,facts:f}=course;
 const source=officialRequirementLink(course.source?.url,asset.code);
 const identity=officialRequirementLink(course.identityEvidence?.sourceUrl,asset.code);
 const application=officialRequirementLink(f.applicationUrl,asset.code)||officialRequirementLink(f.applicationUrl,'KPM')||
  (/^https:\/\/(?:[a-z0-9-]+\.)*mohe\.gov\.my\//i.test(f.applicationUrl)?f.applicationUrl:null);
 const related=course.relatedOfferings||[];
 return <div data-offering-id={course.id}>
  <button autoFocus className="ux-back" onClick={back}><ArrowLeft/>{t('Kembali ke Program','Back to Programmes')}</button>
  <section className="ux-box ux-summary">
   <UniversityLogo code={asset.code} large/>
   <div><BookmarkButton store={bookmarks} target={courseKey(course.id)} t={t}/><h2>{p.name}</h2>
    <div>{[[GraduationCap,courseLevel(p.level,t)],[CalendarDays,programmeDuration(course,t)],[BookOpen,f.studyMode],[MapPin,f.campus||t('Kampus belum disahkan','Campus not verified')]].map(([Icon,value],i)=>value&&<span key={i}><Icon/>{value}</span>)}</div>
    <small>{[asset.name,p.officialCode,course.academicSession].filter(Boolean).join(' · ')}</small>
   </div>
   <div>
    <Official url={source||identity}>{t('Sumber program rasmi','Official programme source')}</Official>
    <Official url={application||admissionPortals[asset.code]}>{application?t('Laman permohonan rasmi','Official application website'):t('Portal kemasukan rasmi','Official admissions portal')}</Official>
   </div>
  </section>
  <Requirements key={course.id} course={course} provider={asset.code} t={t}/>
  <details className="ux-box ux-more"><summary>{t('Maklumat program dan rujukan','Programme information and references')}</summary>
   <p>{[p.faculty,f.department,f.campusLocation,f.campusState,f.intake].filter(Boolean).join(' · ')}</p>
   <p>{f.description}</p><p>{f.structure}</p>
   <p>{[f.applicationChannel,f.applicationMethod,f.applicationPeriod,f.applicationInstructions].filter(Boolean).join(' · ')}</p>
   <Official url={officialRequirementLink(f.campusUrl,asset.code)}>{t('Maklumat kampus','Campus information')}</Official>
   {source!==identity&&<Official url={identity}>{t('Rujukan identiti program','Programme identity source')}</Official>}
   {related.length>0&&<><h3>{t('Penawaran berkaitan — rujukan berasingan','Related offerings — separate references')}</h3>
    {related.map(r=><details key={r.offeringId}>
     <summary>{[r.campus,r.studyMode,r.duration,r.academicSession].filter(Boolean).join(' · ')||t('Penawaran berkaitan','Related offering')}</summary>
     <ProgrammeRequirementsViewer course={{id:r.offeringId,programme:p,requirements:r.requirements}} t={t}/>
    </details>)}</>}
  </details>
 </div>;
}
