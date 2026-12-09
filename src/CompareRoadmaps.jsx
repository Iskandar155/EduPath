import {useId,useState} from 'react';
import {fieldName} from '../shared/roadmap';
import {SpmComparison} from './SpmPreparation.jsx';
import {pathwayGuidance,pathwayInsight} from './pathwayGuidance.js';
import './compare-roadmaps.css';

function GuidanceList({title,items,children}) {
 return <div className="pathway-guidance-list"><h4>{title}</h4>{items?.length>0&&<ul>{items.map(text=><li key={text}>{text}</li>)}</ul>}{children}</div>;
}
export default function CompareRoadmaps({data,t,language,selections,onSpmSelect,renderJourney,savedRoadmaps}) {
 const [active,setActive]=useState('RECOMMENDED'),uid=useId();
 const plans=[data.recommended,data.interest],guidance=plans.map(plan=>pathwayGuidance(data,plan,selections[plan.mode],t,language));
 const labels={RECOMMENDED:t('Bidang Cadangan Akademik','Academic Recommended Field'),INTEREST:t('Minat Pilihan Saya','My Chosen Interest')};
 return <div className="roadmap-comparison" id="education-journey-start">
  <section className="compare-section" data-comparison-summary aria-labelledby={`${uid}-summary`}>
   <h2 id={`${uid}-summary`}>{t('Ringkasan Perbandingan','Comparison Summary')}</h2>
   <div className="compare-summary-cards personalised-pathways">{plans.map((plan,i)=>{const g=guidance[i];return <article key={plan.mode} data-guidance-mode={plan.mode}>
    <span className="journey-eyebrow">{t('Laluan','Pathway')} {i+1} · {labels[plan.mode]}</span><h3>{fieldName(plan.field,language)}</h3>
    {g.programme&&<p className="guidance-programme">{t('Program dipilih','Selected programme')}: {g.programme}</p>}
    <GuidanceList title={t('Kekuatan Akademik','Academic Strengths')} items={g.strengths}/>
    <GuidanceList title={t('Padanan Minat Kerjaya','Career Interest Alignment')} items={g.interests}/>
    <GuidanceList title={t('Apa yang Akan Dipelajari','What You Will Study')} items={g.study}>
     {g.recordedText?<details className="guidance-catalogue"><summary>{t('Penerangan program dalam katalog','Recorded programme overview')}</summary><p>{g.recordedText}</p><small>{t('Teks rujukan katalog untuk program dipilih, bukan pengesahan bahawa setiap modul ditawarkan. Semak kurikulum semasa dengan universiti.','Catalogue reference text for the selected programme, not confirmation that every module is offered. Check the current curriculum with the university.')}</small></details>:<p className="guidance-note">{t('Struktur modul khusus belum tersedia dalam rekod program dipilih.','Specific module details are not available in the selected programme record.')}</p>}
    </GuidanceList>
    <GuidanceList title={t('Cabaran Pembelajaran','Learning Challenges')} items={g.challenges}/>
    <details className="guidance-explore" key={plan.field+'-'+g.programme}><summary>{t('Terokai Lagi','Explore More')}</summary>
     <GuidanceList title={t('Kemahiran untuk Dibina','Skills to Develop')} items={g.skills}/>
     <GuidanceList title={t('Peluang Kerjaya Masa Hadapan','Future Career Opportunities')}>
      {g.careers.length?<ul>{g.careers.map(c=><li key={c.name}><strong>{c.name}</strong> — {c.description}</li>)}</ul>:<p>{t('Tiada kerjaya berkaitan direkodkan untuk program dalam laluan ini.','No related careers are recorded for the programmes in this pathway.')}</p>}
      <p className="guidance-note">{t('Contoh daripada program dalam laluan ini; penerangan tugas umum, bukan jaminan pekerjaan atau kelayakan profesional.','Examples from this pathway’s programmes; general duty descriptions, not employment or professional eligibility guarantees.')}</p>
     </GuidanceList>
     <GuidanceList title={t('Persediaan Disarankan','Recommended Preparation')} items={g.preparation}/>
    </details>
   </article>;})}</div>
   <div className="compare-personal-guidance"><h3>{t('Pandangan Peribadi Anda','Your Personalised Insight')}</h3><p>{pathwayInsight(data,guidance,t,language)}</p><p className="guidance-note">{t('Gred Tingkatan 3 membantu perancangan, bukan bukti kelayakan SPM atau kemasukan universiti.','Form 3 grades support planning; they are not proof of SPM or university entry eligibility.')}</p></div>
  </section>
  <SpmComparison data={data} selections={selections} onSelect={onSpmSelect} t={t}/>
  <section className="compare-section compare-roadmaps" aria-labelledby={`${uid}-roadmaps`}>
   <h2 id={`${uid}-roadmaps`}>{t('Perbandingan Roadmap','Roadmap Comparison')}</h2>
   <div className="compare-mobile-switch" role="group" aria-label={t('Pilih roadmap untuk dipaparkan','Choose roadmap to display')}>{['RECOMMENDED','INTEREST'].map(mode=><button type="button" key={mode} aria-pressed={active===mode} aria-controls={`${uid}-${mode}`} onClick={()=>setActive(mode)}>{labels[mode]}</button>)}</div>
   <div className="compare-roadmaps-grid">{plans.map(plan=><div id={`${uid}-${plan.mode}`} key={plan.mode} data-compare-lane={plan.mode} data-active={active===plan.mode}>{renderJourney(plan,plan.mode)}</div>)}</div>
   <details className="compare-history"><summary>{t('Roadmap tersimpan','Saved roadmaps')}</summary>{savedRoadmaps}</details>
  </section>
 </div>;
}
