import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowDown, BookOpen, Compass, GitCompareArrows, Languages, MapPinned, Route, Save, Sparkles } from 'lucide-react';
import { api } from './api';
import { useAuth } from './auth';
import { useEducationLanguage } from './useEducationLanguage';
import { fieldName, ROADMAP_FIELDS } from '../shared/roadmap';
import { subjectKey } from '../shared/entryRequirements';
import StudentProgrammeView from './StudentProgrammeView';
import ProgrammeDisclosureGroup from './ProgrammeDisclosureGroup';
import AccessibleDialog from './AccessibleDialog';
import SpmPreparation from './SpmPreparation.jsx';
import CompareRoadmaps from './CompareRoadmaps.jsx';
import JourneyStage from './JourneyStage.jsx';
import {selectedSpmId} from './spmPreparation.js';
import HistoricalEducationRoadmap from './HistoricalEducationRoadmap';
import EducationDisclaimer from './EducationDisclaimer';
import StudentScopeNotice from './StudentScopeNotice';
import {V2_VERSION} from '../shared/assessmentV2.js';
import {historyOutsideScope,isActiveStudentField} from '../shared/studentScope.js';
import './assessment.css';
import './roadmap.css';
import './education-roadmap-v2.css';
import { useCoursePreviewCapability } from './CoursePreviewEntry';
import { coursePreviewPath } from './coursePreviewModel.js';
import UnifiedRoadmap from './UnifiedRoadmap';
import ComparePathwaysPanel from './ComparePathwaysPanel';
import { ChangeInterestDialog, RoadmapHero, RoadmapTabs } from './RoadmapChrome';

const featureNames={count:['Bilangan subjek','Subject count'],math:['Matematik','Mathematics'],science:['Sains','Science'],computing:['Asas Sains Komputer','Computing'],technical:['RBT','Design & Technology'],humanities:['Bahasa dan kemanusiaan','Languages & humanities'],creative:['Seni dan muzik','Arts & music'],stemMinimum:['Indeks terendah Matematik/Sains','Lower Mathematics/Science index'],scienceAboveMath:['Perbezaan indeks Sains − Matematik','Science − Mathematics index']};
const levelNames={CERTIFICATE:['Sijil','Certificate'],PRE_DIPLOMA:['Pra-Diploma','Pre-Diploma'],DIPLOMA:['Diploma','Diploma'],FOUNDATION:['Asasi','Foundation'],MATRICULATION:['Matrikulasi','Matriculation'],STPM:['STPM / Tingkatan 6','STPM / Form 6']};
const levelName=(key,t)=>levelNames[key]?t(...levelNames[key]):key;

function RequirementsNote({t}) {return <p className="journey-note">{t('Cadangan pakej sekolah, bukan syarat kemasukan kebangsaan. Semak subjek, kekosongan dan dasar penempatan dengan sekolah. Tiada gred minimum rasmi direka.','Suggested school package, not a national admission rule. Check subjects, availability and placement policy with your school. No official grade cutoff is invented.')}</p>;}

function Journey({plan,language,t,snapshot=false,spmId,onSpmSelect,academics,compact=false}) {
 const [selected,setSelected]=useState(null);
 useEffect(()=>setSelected(null),[plan]);
 useEffect(()=>setSelected(s=>s?.kind==='post'?{kind:'post',id:spmId}:s),[spmId]);
 const selectedPackage=plan.packages.find(p=>selected?.kind==='package'&&p.id===selected.id);
 const alignment=id=>selectedPackage&&plan.targets.some(r=>r.offeringId===id&&r.qualification==='SPM'&&selectedPackage.subjects.some(s=>subjectKey(s)===subjectKey(r.subject)));
 const onward=id=>plan.connections.some(e=>selected?.kind==='post'&&e.from===selected.id&&e.to===id);
 const isSelected=(kind,id)=>selected?.kind===kind&&selected.id===id;
 const selectionButton=(kind,id)=><button type="button" className="button outline journey-select" aria-pressed={isSelected(kind,id)} onClick={()=>{setSelected(s=>s?.kind===kind&&s.id===id?null:{kind,id});if(kind==='post')onSpmSelect(id);}}>{isSelected(kind,id)?t('Dipilih — batal pilihan','Selected — clear'):t('Pilih laluan ini','Select this option')}</button>;
 const title=compact?(plan.mode==='RECOMMENDED'?t('Bidang Cadangan Akademik','Academic Recommended Field'):t('Minat Pilihan Saya','My Chosen Interest')):plan.mode==='RECOMMENDED'?t('Roadmap Panduan Akademik','Academic Guidance Roadmap'):t('Roadmap Minat Saya','My Interest Roadmap');
 const empty=t('Tiada pilihan lengkap yang berkaitan dan disokong sumber dalam katalog. Rujuk kaunselor atau semak semula selepas data ditambah.','No relevant, source-supported complete options in the catalogue. Consult a counsellor or check again when data is added.');
 return <article className="journey-plan" data-roadmap-mode={plan.mode} aria-label={title}>
  <header className="journey-plan-heading"><span>{title}</span><h2>{fieldName(plan.field,language)}</h2>{!compact&&<p>{plan.mode==='RECOMMENDED'?(plan.scopeSelection?t('Subbidang pilihan anda dalam arah akademik umum; bukan ramalan khusus subbidang.','Your chosen subfield within a broad academic direction; not a specific subfield prediction.'):t('Arah utama daripada keputusan akademik yang disimpan.','Primary direction from saved academic results.')):t('Bidang pilihan anda; ramalan akademik asal tidak diubah.','Your chosen field; the original academic prediction is unchanged.')}</p>}</header>
  <JourneyStage compact={compact} step={1} title={t('Tingkatan 3 · Titik permulaan','Form 3 · Starting point')} layer="start"><p>{t('Terokai kekuatan anda. Keputusan ini bukan keputusan SPM dan bukan had kekal terhadap cita-cita anda.','Explore your strengths. These are not SPM results and do not permanently limit your ambitions.')}</p></JourneyStage>
  <ArrowDown className="journey-arrow" aria-hidden/>
  <JourneyStage compact={compact} step={2} title={t('Tingkatan 4 & 5 · Pakej subjek','Form 4 & 5 · Subject packages')} layer="packages"><RequirementsNote t={t}/>
   <div className="journey-options">{(compact?plan.packages.slice(0,3):plan.packages).map(p=><article className="journey-option" data-option="package" data-selected={isSelected('package',p.id)} key={p.id}><h4>{p.name}</h4><ul>{p.subjects.map(s=><li key={s}>{s}</li>)}</ul><p>{t('Bidang berkaitan','Related fields')}: {p.fields.map(f=>fieldName(f,language)).join(', ')}</p>
<details><summary>{t('Syarat / persediaan akademik','Requirements / academic preparation')}</summary><RequirementsNote t={t}/><p>{t('Asas cadangan: padanan bidang serta subjek yang direkodkan berikut','Recommendation basis: field alignment and these recorded subjects')}: {p.academicBasis.map(r=>r.subject).join(', ')||t('Tiada subjek sebanding direkodkan','No comparable subjects recorded')}.</p><a href={p.sourceUrl} target="_blank" rel="noreferrer">{t('Rangka pakej KSSM KPM; bukan pengesahan pakej sekolah ini','KPM KSSM package framework; not verification of this school package')}</a></details>{selectionButton('package',p.id)}</article>)}</div>{!plan.packages.length&&<p>{empty}</p>}
  </JourneyStage><ArrowDown className="journey-arrow" aria-hidden/>
  <JourneyStage compact={compact} step={3} title={t('Sasaran Akademik SPM','SPM Academic Targets')} layer="spm">{compact?<p>{t('Bandingkan syarat program yang dipilih dalam jadual di atas.','Compare the selected programme requirements in the table above.')} <a href="#comparison-spm">{t('Lihat perbandingan SPM','View SPM comparison')}</a></p>:<SpmPreparation key={spmId??'empty'} plan={plan} selectedId={spmId} onSelect={id=>{onSpmSelect(id);setSelected({kind:'post',id});}} academics={academics} snapshot={snapshot} t={t}/> } </JourneyStage>
  <ArrowDown className="journey-arrow" aria-hidden/>
  <JourneyStage compact={compact} step={4} title={t('Selepas SPM · Pilihan alternatif','Post-SPM · Alternative routes')} layer="postSpm"><p>{t('Ini pilihan alternatif, bukan urutan wajib semua kelayakan. Maksimum tiga pilihan keseluruhan.','These are alternatives, not a compulsory sequence of all qualifications. Maximum three options in total.')}</p>
   <ProgrammeDisclosureGroup className="journey-options">{(compact?plan.postSpm.slice(0,3):plan.postSpm).map(p=><article className="journey-option" data-option="post" data-selected={isSelected('post',p.id)} data-linked={!!alignment(p.id)} key={p.id}><span className="journey-tag">{levelName(p.level,t)}</span>

    <StudentProgrammeView course={p.national?{...p.course,facts:{...p.course.facts,campus:p.providerName}}:p.course} institutionLabel={p.national?t('Penyedia / maklumat institusi','Provider / institutional information'):undefined} showUniversityLogo t={t}/>
    {alignment(p.id)&&<p className="journey-link-note">{t('Pertindihan persediaan subjek — bukan jaminan kemasukan','Subject preparation overlap — not guaranteed admission')}</p>}
    <details className="journey-notes"><summary>{t('Nota laluan seterusnya','Next-step notes')}</summary>{p.national&&<p>{t('Laluan kebangsaan; institusi ditentukan melalui penempatan, bukan kampus universiti.','National pathway; institution determined through placement, not a university campus.')}</p>}<p>{t('Langkah seterusnya','Next step')}: {plan.connections.some(e=>e.from===p.id)?t('Pilihan bersyarat yang diserlahkan di bawah.','Highlighted conditional options below.'):t('Semak laluan kelayakan diterima di bawah. Tiada sambungan program khusus disahkan dalam katalog; kemajuan tidak dijamin.','Review accepted qualification routes below. No documented programme-specific connection in the catalogue; progression is not guaranteed.')}</p></details>{selectionButton('post',p.id)}</article>)}</ProgrammeDisclosureGroup>
   {!plan.postSpm.length&&<p>{empty}</p>}{!!plan.unavailableLevels.length&&<details><summary>{t('Laluan tanpa data lengkap yang berkaitan','Routes without complete relevant data')}</summary><p>{plan.unavailableLevels.map(l=>levelName(l,t)).join(', ')}</p><p>{t('Tidak ditambah sebagai pilihan rekaan.','Not added as invented options.')}</p></details>}
  </JourneyStage><ArrowDown className="journey-arrow" aria-hidden/>
  <JourneyStage compact={compact} step={5} title={t('Sarjana Muda · Destinasi pengajian','Bachelor’s Degree · Study destinations')} layer="degrees">
   <p className="journey-note">{t('Laluan kelayakan diterima tidak bermakna setiap Diploma atau Asasi diterima. Penuhi syarat khusus dan semak pengiktirafan; hanya sambungan program dengan bukti tersimpan diserlahkan.','An accepted qualification route does not mean every Diploma or Foundation is accepted. Meet specific conditions and check recognition; only programme connections with stored evidence are highlighted.')}</p>
   <ProgrammeDisclosureGroup className="journey-options">{(compact?plan.degrees.slice(0,3):plan.degrees).map(p=><article className="journey-option" data-option="degree" data-selected={isSelected('degree',p.id)} data-linked={onward(p.id)} key={p.id}><StudentProgrammeView course={p.course} showUniversityLogo t={t}/><details className="journey-notes"><summary>{t('Laluan kelayakan direkodkan','Recorded qualification routes')}</summary><p> {p.acceptedRoutes.map(r=>levelName(r,t)).join(', ')}</p></details>
    {plan.connections.filter(e=>e.to===p.id&&e.from===selected?.id).map(e=><p className="journey-link-note" key={e.from}><a href={e.sourceUrl} target="_blank" rel="noreferrer">{t('Sambungan bersyarat: sumber rasmi','Conditional progression: official source')}</a><br/>{e.conditions.officialText||e.conditions.description||e.conditions.note}</p>)}{selectionButton('degree',p.id)}</article>)}</ProgrammeDisclosureGroup>{!plan.degrees.length&&<p>{empty}</p>}
  </JourneyStage><ArrowDown className="journey-arrow" aria-hidden/>
  <JourneyStage compact={compact} step={6} title={t('Kerjaya masa hadapan','Future careers')} layer="careers"><div className="journey-options">{(compact?plan.careers.slice(0,3):plan.careers).map(c=><article className="journey-option" data-option="career" data-linked={selected?.kind==='degree'&&c.from.includes(selected.id)} data-selected={isSelected('career',c.name)} key={c.name}><h4>{c.name}</h4><details><summary>{t('Persediaan / syarat kerjaya','Preparation / career requirements')}</summary><p>{t('Peluang daripada rekod program berikut, bukan jaminan pekerjaan','Opportunities recorded for these programmes, not guaranteed employment')}: {plan.degrees.filter(d=>c.from.includes(d.id)).map(d=>d.name).join('; ')}.</p><p>{t('Syarat lesen atau pendaftaran profesional khusus belum direkodkan; semak badan profesional atau majikan.','Specific licensing or professional registration conditions are not recorded; check with the professional body or employer.')}</p>{c.sources?.map(url=><p key={url}><a href={url} target="_blank" rel="noreferrer">{t("Sumber kerjaya rasmi","Official career source")}</a></p>)}</details>{selectionButton('career',c.name)}</article>)}</div>{!plan.careers.length&&<p>{t('Tiada maklumat kerjaya dalam rekod program terpilih.','No career information stored for the selected programmes.')}</p>}</JourneyStage>
  {snapshot&&<p className="journey-note">{t('Snapshot sejarah: butiran sumber ketika disimpan. Semak pelan terkini sebelum membuat perancangan baharu.','Historical snapshot: source details at save time. Check the current plan before making new plans.')}</p>}
 </article>;
}
function CurrentRoadmap() {
 const {token}=useAuth(),[language,setLanguage]=useEducationLanguage(),[search,setSearch]=useSearchParams();
 const t=(bm,en)=>language==='bm'?bm:en,planId=search.get('plan'),requestedInterest=isActiveStudentField(search.get('interest'))?search.get('interest'):null;
 const [data,setData]=useState(null),[history,setHistory]=useState([]),[error,setError]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[stale,setStale]=useState(false);
 const [mode,setMode]=useState('RECOMMENDED'),[exploring,setExploring]=useState(false),[field,setField]=useState(ROADMAP_FIELDS[0]),[reload,setReload]=useState(0);
 const [spmChoices,setSpmChoices]=useState({});
 const choices=spmChoices.revision===data?.revision?spmChoices:{};
 const spmSelections={RECOMMENDED:selectedSpmId(data?.recommended,choices.RECOMMENDED),INTEREST:selectedSpmId(data?.interest,choices.INTEREST)};
 const selectSpm=(mode,id)=>setSpmChoices(old=>({...old,...(old.revision!==data?.revision?{RECOMMENDED:null,INTEREST:null}:{}),revision:data?.revision,[mode]:id}));
 const lock=useRef(false),selectRef=useRef(null),requestVersion=useRef(0);
 useEffect(()=>{const version=++requestVersion.current;setData(null);setError(null);setMode(requestedInterest&&!planId?'INTEREST':'RECOMMENDED');setNotice('');
  Promise.all([api(planId?'/student/roadmaps/'+encodeURIComponent(planId):requestedInterest?'/student/roadmaps/explore':'/student/roadmaps/current',{token,...(!planId&&requestedInterest?{method:'POST',body:{field:requestedInterest}}:{})}),api('/student/roadmaps',{token})])
   .then(([result,list])=>{if(version!==requestVersion.current)return;setData(result.roadmaps);setHistory(list.snapshots);setStale(!!result.recommendationNeedsRegeneration);setField(result.roadmaps.interest?.field||ROADMAP_FIELDS[0]);})
   .catch(e=>{if(version===requestVersion.current)setError(e);});
  return()=>{requestVersion.current++;};
 },[token,planId,reload,requestedInterest]);
 useEffect(()=>{if(exploring)selectRef.current?.focus();},[exploring]);
 // Revisit from academic results / assessment in another tab without losing
 // the comparison mode or manually explored interest. Saved snapshots stay frozen.
 const interestField=data?.interest?.field,academicField=data?.academicField;
 useEffect(()=>{
  if(planId)return;
  let disposed=false;
  const refresh=async()=>{
   if(lock.current)return;
   const version=requestVersion.current;
   try {const result=await api(interestField||academicField?'/student/roadmaps/explore':'/student/roadmaps/current',{token,...(interestField||academicField?{method:'POST',body:{field:interestField??null,academicField:academicField??null}}:{})});
    if(!disposed&&version===requestVersion.current&&!lock.current)setData(result.roadmaps);
   }catch(e){if(!disposed)setError(e);}
  };
  window.addEventListener('focus',refresh);
  return()=>{disposed=true;window.removeEventListener('focus',refresh);};
 },[token,planId,interestField,academicField]);
 async function explore(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError(null);const version=requestVersion.current;
  try{const result=await api('/student/roadmaps/explore',{token,method:'POST',body:{field,academicField:data?.academicField??null}});if(version!==requestVersion.current)return;setData(result.roadmaps);setMode('INTEREST');setExploring(false);setNotice(t('Pratonton minat dijana. Tekan Simpan Roadmap untuk menyimpan pilihan ini.','Interest preview generated. Select Save Roadmaps to keep this choice.'));}
  catch(e){if(version===requestVersion.current)setError(e);}finally{lock.current=false;setBusy(false);}}
 async function save(){if(lock.current||!data)return;lock.current=true;setBusy(true);setError(null);const version=requestVersion.current;
  try{const result=await api('/student/roadmaps',{token,method:'POST',body:{field:data.interest?.field??null,academicField:data.academicField??null,revision:data.revision}});if(version===requestVersion.current)setSearch({plan:String(result.id)});}
  catch(e){if(version===requestVersion.current)setError(e);}finally{lock.current=false;setBusy(false);}}
 async function chooseAcademic(value){if(lock.current)return;lock.current=true;setBusy(true);setError(null);const version=requestVersion.current;
  try{const result=await api('/student/roadmaps/explore',{token,method:'POST',body:{field:data.interest?.field??null,academicField:value||null}});if(version===requestVersion.current)setData(result.roadmaps);}
  catch(e){setError(e);}finally{lock.current=false;setBusy(false);}}
 const academicOverview=data&&(<section className="panel career-panel"><h2><BookOpen size={22}/> {t('Kekuatan Akademik Semasa Anda','Your Current Academic Strengths')}</h2><p>{t('Gred Tingkatan 3 yang direkodkan — bukan keputusan SPM atau bukti kelayakan masuk.','Recorded Form 3 grades — not SPM results or evidence of admission eligibility.')}</p><div className="roadmap-grades">{data.academics.map(r=><span key={r.id}>{r.subject.name} <strong>{r.grade}</strong></span>)}</div><Link to="/student/academic-results">{t('Kemaskini keputusan akademik','Update academic results')}</Link>
    {data.prediction.status!=='CLASSIFIED'&&<p className="career-notice">{data.prediction.status==='INSUFFICIENT_RESULTS'?t('Simpan sekurang-kurangnya tiga gred sebenar. Subjek yang tiada tidak dianggap gagal.','Save at least three actual grades. Missing subjects are not treated as failures.'):t('Pokok keputusan tidak mengenal pasti arah khusus daripada corak gred ini. Terokai minat dan bincang pilihan dengan kaunselor.','The tree did not identify a specific direction from this grade pattern. Explore your interests and discuss options with a counsellor.')}</p>}
    <details data-decision-path><summary>{t('Mengapa pokok keputusan memilih arah ini?','Why did the decision tree choose this direction?')}</summary><p>{t('Pokok keputusan berasaskan peraturan, bukan model ML terlatih. Tiada data latihan berlabel atau ketepatan ramalan yang diukur. Ambang indeks ialah heuristik panduan EduPath, bukan syarat rasmi sekolah/universiti.','A predefined rule-based decision tree, not a trained ML model. No labelled training data or measured predictive accuracy. Index splits are EduPath guidance heuristics, not official school/university requirements.')}</p><p>{data.prediction.version} · {t('Gred ditukar kepada indeks 0–100; hanya subjek disimpan digunakan. Penilaian minat tidak digunakan dalam ramalan ini.','Grades are encoded on a 0–100 index; only saved subjects are used. Career interests do not enter this prediction.')}</p><ol>{data.prediction.path.map((p,i)=><li key={i}>{featureNames[p.feature]?t(...featureNames[p.feature]):p.feature}: {p.value??t('tiada','missing')} · {t('ambang','split')} ≥ {p.threshold} → {p.branch==='yes'?t('ya','yes'):p.branch==='no'?t('tidak','no'):t('cabang data tiada','missing-data branch')}</li>)}</ol>{!!data.prediction.missingSubjects.length&&<p>{t('Subjek STEM belum direkodkan','Unrecorded STEM subjects')}: {data.prediction.missingSubjects.join(', ')}.</p>}</details>
   </section>);
 const savedRoadmaps=data&&(<section className="panel career-panel">{mode!=='COMPARE'&&<details><summary>{t('Bagaimana tiga pilihan teratas disusun?','How are the top three options ranked?')}</summary><p>{t('Ramalan pokok keputusan memilih bidang sahaja. Ranking berasingan mengutamakan padanan kategori katalog, syarat berstruktur dan laluan kelayakan direkodkan. Satu program dikira sekali; selepas SPM mengutamakan kepelbagaian jenis laluan. Skor bukan kebarangkalian kemasukan.','The tree predicts the field only. Separate ranking prioritises catalogue category matches, structured requirements and recorded qualification routes. Each programme appears once; Post-SPM favours a diversity of pathway types. Scores are not admission probabilities.')}</p><p>{data.recommended.ranking.method}</p></details>}<h2>{t('Roadmap tersimpan','Saved roadmaps')}</h2>{history.length?<ul>{history.map(h=><li key={h.id}><Link to={'/student/roadmap?plan='+h.id}>{new Date(h.createdAt).toLocaleString(language==='bm'?'ms-MY':'en-MY')} · {fieldName(h.field,language)}{h.interestField&&' / '+fieldName(h.interestField,language)}</Link></li>)}</ul>:<p>{t('Pratonton tidak disimpan secara automatik. Gunakan Simpan Roadmap untuk menyimpan sejarah dan bidang minat.','Previews are not saved automatically. Use Save Roadmaps to preserve history and your interest field.')}</p>}<Link to="/student/history">{t('Sejarah penilaian dan cadangan terdahulu','Earlier assessment and recommendation history')}</Link></section>);
 return <div className="career-module education-roadmap academic-journey" lang={language==='bm'?'ms':'en'}>
  <header className="career-header"><div><span className="journey-eyebrow"><Route size={18}/> EDUPATH · {t('Rancang perjalanan anda','Plan your journey')}</span><h1>{t('Peta Laluan Pendidikan','Education Roadmap')}</h1><p>{t('Daripada kekuatan hari ini kepada pilihan masa hadapan.','From today’s strengths to tomorrow’s possibilities.')}</p></div><div className="career-language"><Languages size={18}/><button onClick={()=>setLanguage('bm')} aria-pressed={language==='bm'}>BM</button><button onClick={()=>setLanguage('en')} aria-pressed={language==='en'}>EN</button></div></header>
  <EducationDisclaimer t={t}/>{data?.careerAssessment?.version===V2_VERSION&&<p className="career-notice">{t('Roadmap menggunakan penilaian minat tersimpan; gred dan arah akademik tidak diubah.','This roadmap uses your saved interests; grades and academic direction are unchanged.')} <Link to={'/student/career-assessment?attempt='+data.careerAssessment.attemptId+'&view=history'}>{t('Lihat skor minat','View interest scores')}</Link></p>}
  {error&&<div role="alert" className="form-error">{t('Roadmap tidak dapat diproses.','The roadmap could not be processed.')} {error.status===409?t('Data telah berubah; muat semula sebelum menyimpan.','Data changed; reload before saving.'):error.message}<button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Cuba lagi','Retry')}</button></div>}
  {!data&&!error&&<p role="status">{t('Membina roadmap daripada keputusan anda…','Building your roadmap from saved results…')}</p>}
  {data&&<>
   {planId&&<div className="career-notice" role="status">{t('Snapshot tersimpan','Saved snapshot')} #{planId}. {stale&&t('Gred semasa telah berubah.','Current grades have changed.')} <Link to="/student/roadmap">{t('Jana pelan daripada gred terkini','Generate from current grades')}</Link></div>}
   {notice&&<p className="career-notice" role="status">{notice}</p>}
   {mode!=='COMPARE'&&!data.scopeVersion&&data.prediction.status==='CLASSIFIED'&&<section className="field-summary" aria-label={t('Bidang cadangan anda','Your recommended field')}><div><span className="journey-eyebrow">{t('BIDANG CADANGAN ANDA','YOUR RECOMMENDED FIELD')}</span><h2>{fieldName(data.prediction.field,language)}</h2><p>{t('Panduan berdasarkan peraturan akademik dan gred yang anda simpan. Lihat jejak keputusan di bawah untuk sebab setiap cabang.','Guidance from academic rules using your saved grades. See the decision path below for each branch’s reasoning.')}</p></div><a className="button" href="#education-journey-start">{t('Terokai Roadmap','Explore Roadmap')}<ArrowDown size={16}/></a></section>}
   {planId&&historyOutsideScope(data)&&<StudentScopeNotice historical/>}
   {!planId&&data.scopeVersion&&<section className="panel career-panel"><StudentScopeNotice/>{data.academicField&&data.academicField===data.prediction.field?<p>{t('Arah akademik yang direkodkan','Your recorded academic direction')}: <strong>{fieldName(data.academicField,language)}</strong>. {t('Terokai pilihan berkaitan di bawah. Ini panduan persediaan, bukan jaminan kemasukan.','Explore related options below. This is preparation guidance, not an admission guarantee.')}</p>:data.academicOptions?.length?<><p>{t('Keputusan akademik menyokong bidang umum. Pilih subbidang untuk diterokai; pilihan ini bukan ramalan khusus.','Your grades support a broad area. Choose a subfield to explore; this choice is not a specific prediction.')}</p><label>{t('Pilihan dalam arah akademik','Explore within your academic direction')}<select data-academic-subfield value={data.academicField||''} disabled={busy} onChange={e=>chooseAcademic(e.target.value)}><option value="">{t('Pilih subbidang','Choose a subfield')}</option>{data.academicOptions.map(f=><option key={f} value={f}>{fieldName(f,language)}</option>)}</select></label></>:<p>{t('Belum ada arah akademik yang disokong dalam skop semasa. Keputusan asal dikekalkan; anda boleh meneroka bidang yang disokong melalui Minat Saya.','No supported academic direction is available in the current scope. Your original result is preserved; you can explore the supported fields through My Interest.')}</p>}</section>}
   {mode!=='COMPARE'&&academicOverview}
   <nav className="journey-toolbar" aria-label={t('Mod roadmap','Roadmap modes')}><button className="button" aria-pressed={mode==='RECOMMENDED'} onClick={()=>setMode('RECOMMENDED')}>{t('Roadmap Cadangan','Recommended Roadmap')}</button>
    {!planId&&<button className="button outline" disabled={busy} onClick={()=>setExploring(v=>!v)}><Sparkles size={18}/>{t('Teroka Bidang Minat Saya','Explore My Interest')}</button>}
    {data.interest&&<><button className="button outline" aria-pressed={mode==='INTEREST'} onClick={()=>setMode('INTEREST')}>{t('Roadmap Minat Saya','My Interest Roadmap')}</button><button className="button outline" aria-pressed={mode==='COMPARE'} onClick={()=>setMode('COMPARE')}><GitCompareArrows size={18}/>{t('Bandingkan Roadmap','Compare Roadmaps')}</button></>}
    {!planId&&<button className="button outline" disabled={busy||data.prediction.status==='INSUFFICIENT_RESULTS'||data.scopeVersion&&!data.academicField&&!data.interest} onClick={save}><Save size={18}/>{busy?t('Memproses…','Processing…'):t('Simpan Roadmap','Save Roadmaps')}</button>}
   </nav>
   {exploring&&!planId&&<AccessibleDialog title={t('Apakah bidang yang ingin anda terokai?','Which field would you like to explore?')} closeLabel={t('Tutup pemilihan bidang','Close field selector')} onClose={()=>setExploring(false)}><form onSubmit={explore} className="journey-interest">{data.careerAssessment?.version===V2_VERSION&&data.careerAssessment.status==='COMPLETED'&&<p data-interest-v2-guidance>{t('Minat teratas yang direkodkan','Recorded top interests')}: {(data.careerAssessment.primaryTies||[]).map(f=>fieldName(f,language)).join(' / ')}. {t('Pilih bidang untuk diterokai; arah akademik kekal berasingan.','Choose a field to explore; academic direction remains separate.')}</p>}<label htmlFor="roadmap-interest">{t('Pilih satu bidang','Select one field')}</label><select ref={selectRef} id="roadmap-interest" value={field} onChange={e=>setField(e.target.value)}>{ROADMAP_FIELDS.map(f=><option key={f} value={f}>{fieldName(f,language)}</option>)}</select><p>{t('Tidak perlu ulang penilaian. Sasaran masa hadapan tetap ditunjukkan walaupun gred semasa perlu diperkukuh.','No need to retake the assessment. Future targets remain visible even when current grades need strengthening.')}</p><button className="button" disabled={busy}>{t('Jana Roadmap Minat','Generate Interest Roadmap')}</button> <button className="button outline" type="button" disabled={busy} onClick={()=>setExploring(false)}>{t('Batal','Cancel')}</button></form></AccessibleDialog>}
   {mode==='COMPARE'&&data.interest?<CompareRoadmaps data={data} t={t} language={language} selections={spmSelections} onSpmSelect={selectSpm} academicOverview={academicOverview} savedRoadmaps={savedRoadmaps} renderJourney={(plan,roadmapMode)=><Journey key={roadmapMode+data.revision} compact plan={plan} t={t} language={language} snapshot={!!planId} academics={data.academics} spmId={spmSelections[roadmapMode]} onSpmSelect={id=>selectSpm(roadmapMode,id)}/>}/>:
   <div id="education-journey-start" className="journey-layout">
    {mode!=='INTEREST'&&<Journey key={'recommended-'+data.revision} plan={data.recommended} t={t} language={language} snapshot={!!planId} academics={data.academics} spmId={spmSelections.RECOMMENDED} onSpmSelect={id=>selectSpm('RECOMMENDED',id)}/>}
    {mode!=='RECOMMENDED'&&data.interest&&<Journey key={'interest-'+data.revision} plan={data.interest} t={t} language={language} snapshot={!!planId} academics={data.academics} spmId={spmSelections.INTEREST} onSpmSelect={id=>selectSpm('INTEREST',id)}/>}
   </div>}
   {mode!=='COMPARE'&&savedRoadmaps}
  </>}
 </div>;
}
export default function EducationRoadmap(){
 const {id}=useParams(),[search]=useSearchParams();
 // Saved plans and explicit classic links must never depend on discovery or ML.
 if(id)return <HistoricalEducationRoadmap/>;
 if(search.get('plan')||search.get('workflow')==='legacy'||isActiveStudentField(search.get('interest')))return <CurrentRoadmap/>;
 return <RoadmapEntry/>;
}
function RoadmapEntry(){
 const {token}=useAuth(),[search,setSearch]=useSearchParams(),[retry,setRetry]=useState(0);
 const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const capability=useCoursePreviewCapability(token,retry);
 const [changingInterest,setChangingInterest]=useState(false);
 const [assessmentInfo,setAssessmentInfo]=useState(null);
 const [activeSelection,setActiveSelection]=useState(null);

 const activeTab=search.get('tab')==='compare'?'compare':'roadmap';
 const preview=search.get('workflow')==='course'&&['CUSTOM','ASSESSMENT'].includes(search.get('mode'));
 const queryField=search.get('mode')==='CUSTOM'&&isActiveStudentField(search.get('field'))?search.get('field'):'';
 const selectionKey=preview?search.get('mode')+':'+queryField:'';

 useEffect(()=>{
  if(!token)return;
  let active=true;
  api('/student/dashboard',{token})
   .then(d=>{if(active&&d?.careerAssessment)setAssessmentInfo(d.careerAssessment);})
   .catch(()=>{});
  return()=>{active=false;};
 },[token]);

 if(capability.loading)return <div className="ep-roadmap-shell"><div className="ep-rm-panel ep-rm-state" role="status">{t('Memuatkan…','Loading…')}</div></div>;
 if(capability.error)return <div className="ep-roadmap-shell"><div role="alert" className="ep-rm-panel ep-rm-state">
  <p>{t('Pilihan roadmap tidak dapat dimuatkan.','Unable to load roadmap options.')}</p>
  <button type="button" className="ep-rm-btn-primary" onClick={()=>setRetry(n=>n+1)}>{t('Cuba lagi','Retry')}</button>
 </div></div>;
 if(!capability.enabled)return <CurrentRoadmap/>;

 const assessmentTies=assessmentInfo?.version===V2_VERSION&&assessmentInfo.status==='COMPLETED'
  ?(assessmentInfo.primaryTies||[]).filter(isActiveStudentField):[];
 const currentField=activeSelection?.key===selectionKey?activeSelection.field:queryField;
 const displayField=currentField||(assessmentTies.length===1?assessmentTies[0]:null);
 const hasAssessment=assessmentInfo?.status==='COMPLETED';

 function selectTab(next){
  if(next===activeTab)return;
  const params=new URLSearchParams(search);
  if(next==='compare')params.set('tab','compare');
  else params.delete('tab');
  setSearch(params);
 }
 function handleChooseField(chosenField){
  setChangingInterest(false);
  setActiveSelection(null);
  setSearch({workflow:'course',mode:'CUSTOM',field:chosenField,...(activeTab==='compare'?{tab:'compare'}:{})});
 }

 return <div className="ep-roadmap-shell" lang={language==='bm'?'ms':'en'}>
  <RoadmapHero
   tab={activeTab}
   interestField={displayField}
   interestTies={assessmentTies}
   hasAssessment={hasAssessment}
   onChangeInterest={()=>setChangingInterest(true)}
   t={t}
   language={language}
  />
  <RoadmapTabs activeTab={activeTab} onSelectTab={selectTab} t={t}/>

  {activeTab==='compare'&&(
   <ComparePathwaysPanel
    language={language}
    t={t}
    selectedField={displayField}
    onAssessmentLoaded={info=>{if(info?.status)setAssessmentInfo(info);}}
   />
  )}
   {/* Keep the student's plan, pagination and preference intact across tab changes. */}
   <section hidden={activeTab==='compare'} id="ep-panel-roadmap" role="tabpanel" aria-labelledby="ep-tab-roadmap" className="ep-compare-panel">
    {preview?(
     <UnifiedRoadmap
      key={selectionKey}
      mode={search.get('mode')}
      initialField={queryField}
      onSelectionChange={selection=>setActiveSelection({key:selectionKey,field:selection?.field})}
      embedded
     />
    ):(
     <>
      {!hasAssessment&&(
       <div className="ep-rm-inline-guide">
        <p>{t('Lengkapkan Penilaian Kerjaya untuk menggunakan minat utama anda secara automatik, atau bina peta laluan dengan memilih bidang sendiri.','Complete your Career Assessment to use your top interest automatically, or create a custom roadmap by choosing a field yourself.')}</p>
        <Link className="ep-rm-btn-secondary" to="/student/career-assessment">{t('Penilaian Kerjaya','Career Assessment')}</Link>
       </div>
      )}
      {assessmentTies.length>1&&(
       <div className="ep-rm-inline-guide">
        <p>{t('Penilaian anda mempunyai minat teratas yang seri. Pilih satu bidang melalui butang Tukar Minat atau Daripada Penilaian Kerjaya.','Your assessment has tied top interests. Choose one field via Change Interest or From Career Assessment.')}</p>
       </div>
      )}
      <section className="ep-rm-launch" aria-label={t('Cara memulakan peta laluan','Ways to start your roadmap')}>
       <article className="ep-rm-mode-card">
        <h2><Compass size={22} aria-hidden="true"/>{t('Gunakan Penilaian Kerjaya','Use Career Assessment')}</h2>
        <p>{t('Mulakan daripada minat tertinggi anda dalam penilaian lengkap terkini. Jika terdapat seri, pilih satu bidang.','Start with your strongest interest from your latest completed assessment. If tied, choose one field.')}</p>
        <Link className="ep-rm-btn-primary" to={coursePreviewPath('ASSESSMENT')}>{t('Daripada Penilaian Kerjaya','From Career Assessment')}</Link>
       </article>
       <article className="ep-rm-mode-card">
        <h2><MapPinned size={22} aria-hidden="true"/>{t('Teroka Bidang Pilihan Sendiri','Explore Your Own Field')}</h2>
        <p>{t('Pilih mana-mana daripada lima bidang yang disokong untuk membina peta laluan tanpa perlu menunggu penilaian.','Pick any of the five supported fields to build a roadmap without needing an assessment.')}</p>
        <Link className="ep-rm-btn-secondary" to={coursePreviewPath('CUSTOM')}>{t('Bina Roadmap Sendiri','Create Custom Roadmap')}</Link>
       </article>
      </section>
      <div className="ep-rm-links-row">
       <Link to="/student/history">{t('Sejarah Cadangan','Recommendation History')}</Link>
       <Link to="/student/roadmap?workflow=legacy">{t('Bandingkan bidang (paparan klasik)','Compare fields (classic view)')}</Link>
      </div>
     </>
    )}
   </section>

  <ChangeInterestDialog
   open={changingInterest}
   currentField={displayField}
   assessmentTies={assessmentTies}
   onChoose={handleChooseField}
   onClose={()=>setChangingInterest(false)}
   t={t}
   language={language}
  />
 </div>;
}
