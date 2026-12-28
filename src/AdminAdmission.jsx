import {useState} from 'react';
import {Link} from 'react-router-dom';
import {GraduationCap,Landmark,ClipboardList,ExternalLink} from 'lucide-react';
import {programmeRequirements} from './studentProgramme';
import {RequirementRecord,AdditionalConditions} from './ProgrammeRequirementsViewer';

export function routeLabel(route,t){
 return ({MATRICULATION:t('Matrikulasi','Matriculation'),FOUNDATION:t('Asasi','Foundation'),DIPLOMA:'Diploma',OTHER:t('Lain-lain','Other')})[route]||route;
}
export function verification(r,t){
 const status={VERIFIED:t('Disahkan','Verified'),PENDING_VERIFICATION:t('Menunggu pengesahan','Pending verification'),OUTDATED:t('Lapuk','Outdated')}[r.verificationStatus]||t('Belum disahkan','Unverified');
 return status+(r.conditions?.completeness==='PARTIAL'?t(' · Separa',' · Partial'):'');
}
export default function AdminAdmission({course,p,t}){
 const [selected,select]=useState(null);
 const groups=programmeRequirements(course);
 const group=groups.find(g=>g.route===selected)||groups[0];
 const rows=group?.requirements||[],provider=p.provider?.code||p.university?.universityCode;
 const specific=rows.filter(r=>r.scope!=='GENERAL'),general=rows.filter(r=>r.scope==='GENERAL');
 const additional=rows.filter(r=>r.conditions?.additional?.length);
 const link='/admin/entry-requirements?programmeId='+p.id+(course?'&offeringId='+course.id:'')+(group?'&route='+group.route:'');
 const render=r=><div key={r.id}><mark>{verification(r,t)}</mark><RequirementRecord requirement={r} provider={provider} t={t} sharedNotes/></div>;
 return <div className="req-summary">
  <strong><GraduationCap/>{p.name} · {p.institution}</strong>
  <div className="req-routes">{groups.map(g=><button key={g.route} aria-pressed={g===group} onClick={()=>select(g.route)}>{routeLabel(g.route,t)}</button>)}
   <Link className="req-manage" to={link}><ExternalLink/>{t('Urus Syarat Kemasukan','Manage Entry Requirements')}</Link>
  </div>
  <div className="req-panels">
   <section><h3><ClipboardList/>{t('Syarat Khusus Program','Programme-Specific Requirements')}</h3>
    {!specific.some(r=>r.scope==='PROGRAMME_SPECIFIC')&&<p>{t('Syarat khusus belum disahkan.','Programme-specific requirements not verified.')}</p>}
    {specific.map(render)}
   </section>
   <div><section><h3><Landmark/>{t('Syarat Am Universiti','General University Requirements')}</h3>
    {general.length?general.map(render):<p>{t('Tiada syarat am direkodkan bagi tawaran dan laluan ini.','No general conditions recorded for this offering and route.')}</p>}
    {p.universityId&&<Link to={'/admin/universities?general='+p.universityId}>{t('Urus Syarat Universiti','Manage University Requirements')}</Link>}
   </section>
   <section><h3><ClipboardList/>{t('Syarat Tambahan','Additional Conditions')}</h3>
    {additional.length?additional.map(r=><div key={r.id}><b>{r.scope==='GENERAL'?t('Am','General'):r.scope==='SUBJECT_SELECTION'?t('Subjek','Subjects'):t('Program','Programme')}</b><AdditionalConditions notes={r.conditions.additional} t={t}/></div>):t('Tiada nota tambahan direkodkan.','No additional notes recorded.')}
   </section></div>
  </div>
 </div>;
}
