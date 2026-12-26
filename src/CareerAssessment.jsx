import {Archive,ArrowLeft,ArrowRight,Briefcase,Calculator,CalendarCheck,ChartNoAxesColumnIncreasing,CheckCircle2,ChevronRight,ClipboardCheck,FileText,Info,Laptop,Network,Pencil,Play,RefreshCw,Save,Search,Target,Trophy,Wrench} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {Link,useLocation,useSearchParams} from 'react-router-dom';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {V2_VERSION,V2_FIELDS,V2_QUESTIONS,LIKERT_OPTIONS,V2_THEMES,validLikert} from '../shared/assessmentV2.js';
import {scopeName} from '../shared/studentScope.js';
import {CATEGORY_NAMES} from '../shared/assessment.js';
import AssessmentHistoryResult from './AssessmentHistoryResult';
import {CoursePreviewLink,useCoursePreviewCapability} from './CoursePreviewEntry';
import './assessment.css';
import './interest-v2.css';
import './career-interface.css';


const icons={COMPUTING:Laptop, ICT:Network, BUSINESS_STUDIES:Briefcase, ACCOUNTING:Calculator, ENGINEERING:Wrench};
const illustration=name=>'/images/assessment-'+name+'.webp';
function dateLabel(date,language){
 return new Date(date).toLocaleString(language==='bm'?'ms-MY':'en-MY',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kuala_Lumpur'});
}

function AssessmentBanner({tab,t}){
 const subtitle=tab==='history'?t('Semak keputusan penilaian minat kerjaya terdahulu.','Review your previous career interest assessment results.'):
  tab==='result'?t('Kenali minat kerjaya anda berdasarkan jawapan penilaian.','Discover your career interests based on your assessment responses.'):
  t('Kenali minat anda untuk meneroka laluan pendidikan dan kerjaya yang sesuai.','Discover your interests to find a career and education pathway that suits you.');
 return <header className="ca-hero">
  <img src={illustration(tab==='questions'?'school':tab)} alt=""/>
  <h1><ClipboardCheck aria-hidden/><span>{t('Penilaian Minat Kerjaya','Career Interest Assessment')}</span></h1>
  <p>{subtitle}</p>
 </header>;
}

function FieldArt({top,history}){
 if(top.length===1&&top[0]==='COMPUTING')return <img className="ca-art" alt="" src={illustration(history?'archive':'code')}/>;
 return <div className="ca-symbols" aria-hidden>{top.map(f=>{const Icon=icons[f]||Trophy;return <Icon key={f}/>;})}</div>;
}

export function InterestV2Results({result,language,onRetake,busy=false,history=false}){
 const {token}=useAuth()||{};
 const capability=useCoursePreviewCapability(history?null:token);
 const t=(bm,en)=>language==='bm'?bm:en,top=result.analysis?.primaryTies||[],rows=result.analysis?.ranking||[];
 const answered=result.questions?.filter(q=>validLikert(q.value)).length;
 const title=top.map(f=>scopeName(f,language)).join(' · ')||t('Tidak tersedia','Not available');
 const overview=<div className="ca-overview">
  <FieldArt top={top} history={history}/>
  <div>{top.length>1&&<strong>{t('Minat teratas seri','Top interests tied')}</strong>}
   <h3>{title}</h3>
   {!history&&top.length===1&&<p>{V2_THEMES[top[0]]?.[language]}</p>}
   <div className="ca-complete"><CheckCircle2 aria-hidden/>{!history&&<b>{t('Penilaian Selesai','Assessment Completed')}</b>}
    {answered!=null&&<span>{answered} {t('daripada','of')} {result.questions.length} {t('soalan dijawab','questions answered')}</span>}
   </div>
  </div>
 </div>;
 const chart=<><h2><ChartNoAxesColumnIncreasing/>{t('Pecahan Minat Kerjaya','Career Interest Breakdown')}</h2>
  {rows.length?<div className="ca-plot">
   {rows.map(row=><div key={row.category} data-interest-field={row.category}>
    <span>{scopeName(row.category,language)}{row.tied?t(' (seri)',' (tie)'):''}</span>
    <div><i style={{width:Math.max(0,Math.min(100,row.score/15*100))+'%'}}/></div>
    <b>{row.score??'—'}</b>
   </div>)}
   <div aria-hidden><span/><footer>{[0,3,6,9,12,15].map(n=><span key={n}>{n}</span>)}</footer></div>
   <p>{t('Skor Minat','Interest Score')}</p>
  </div>:<p>{t('Skor tidak tersedia.','Scores unavailable.')}</p>}
 </>;
 const answers=<details><summary>{t('Skor dan jawapan tersimpan','Saved scores and answers')} · {dateLabel(result.assessmentDate,language)}</summary>
  <p>{t('Skor minat = (skor mentah ÷ 15) × 100 bagi setiap bidang. Ini minat yang anda nyatakan, bukan ukuran kebolehan atau kelayakan kemasukan.','Interest score = (raw score ÷ 15) × 100 for each field. These are expressed interests, not measures of ability or admission eligibility.')}</p>
  <p>{t('Neutral bagi ketiga-tiga soalan menghasilkan 60%; sangat tidak setuju menghasilkan 20%. Jumlah tidak semestinya 100%. Skor teratas tidak semestinya menunjukkan minat yang kuat.','Three neutral answers give 60%; strongly disagree gives 20%. Scores need not total 100%. A top rank need not indicate strong interest.')}</p>
  {rows.map(r=><p key={r.category}><b>{r.rank}. {scopeName(r.category,language)} · {r.score}/15 · {Number.isFinite(r.percentage)?r.percentage.toLocaleString(language==='bm'?'ms-MY':'en-MY',{maximumFractionDigits:1})+'%':'—'}</b> — {V2_THEMES[r.category]?.[language]}</p>)}
  {(result.questions||[]).map((q,i)=><article key={q.id}><h3>{i+1}. {q.text?.[language]||t('Teks tidak tersedia','Text unavailable')}</h3><p>{q.value} · {q.answer?.[language]||t('Jawapan tidak tersedia','Answer unavailable')}</p></article>)}
 </details>;
 if(history)return <section className="ca-card ca-detail" data-attempt={result.id} data-interest-results>
  <h2><ChartNoAxesColumnIncreasing/>{t('Butiran Keputusan Penilaian','Assessment Result Details')}</h2>
  <h3><CalendarCheck/>{dateLabel(result.assessmentDate,language)}</h3>
  {overview}{chart}
  <button className="ca-gold" disabled={busy} onClick={onRetake}><Play/>{t('Ambil Penilaian Baharu','Take New Assessment')}</button>
  {answers}
 </section>;
 return <div data-interest-results>
  <div className="ca-pair">
   <section className="ca-card"><h2><Trophy/>{t('Minat Kerjaya Teratas Anda','Your Top Career Interest')}</h2>{overview}</section>
   <section className="ca-card">{chart}</section>
  </div>
  <section className="ca-card ca-next">
   <img alt="" src={illustration('map')}/>
   <div><h2>{t('Langkah Seterusnya','Next Step')}</h2>
    <p>{t('Terokai laluan pendidikan berdasarkan keputusan akademik dan minat kerjaya terkini anda.','Explore an education roadmap based on your academic results and latest career interests.')}</p>
   </div>
   <div><button disabled={busy} onClick={onRetake}><RefreshCw/>{t('Ambil Semula','Retake Assessment')}</button>
    <Link to="?view=history"><Archive/>{t('Sejarah Penilaian','Assessment History')}</Link>
   </div>
   <Link className="ca-gold" to="/student/roadmap">{t('Lihat Peta Laluan Pendidikan','View Education Roadmap')} <ArrowRight/></Link>
  </section>
  <div className="ca-links">{capability.enabled?<><CoursePreviewLink enabled mode="ASSESSMENT" t={t}/><CoursePreviewLink enabled mode="CUSTOM" t={t}/></>:
   !capability.loading&&!capability.error&&top.map(f=><Link key={f} to={'/student/roadmap?interest='+f}>{scopeName(f,language)}</Link>)}</div>
  {answers}
 </div>;
}
function Questions({attempt,q,position,completed,answers,move,save,submit,start,busy,draft,language,t,heading,saved}){
 const percent=Math.round(completed/V2_QUESTIONS.length*100);
 const Icon=icons[q?.field]||ClipboardCheck;
 return <>
  <section className="ca-card ca-question" data-v2-question={attempt?q?.id:undefined}>
   {!attempt?<div className="ca-intro">
    <img alt="" src={illustration('study')}/>
    <div><h2>{t('Kenali minat anda','Discover Your Interests')}</h2>
    <p>{t('Pilih tahap persetujuan anda. Tiada jawapan betul atau salah. Jawapan disimpan semasa anda menjawab.','Choose how much you agree. There are no right or wrong answers. Responses are saved as you answer.')}</p>
    <button className="ca-gold" disabled={busy} onClick={start}>{draft?t('Sambung Penilaian','Continue Assessment'):t('Mula Penilaian Kerjaya','Start Career Assessment')}<ArrowRight/></button></div>
   </div>:q?<><div className="ca-meta"><b>{t('Soalan','Question')} {position+1} {t('daripada','of')} 15</b><b><Icon/>{scopeName(q.field,language)}</b></div>
    <div className="ca-prompt"><img src={illustration('study')} alt=""/>
     <div><h2 key={q.id} ref={heading} tabIndex="-1">{q.text[language]}</h2><p lang={language==='bm'?'en':'ms'}>{q.text[language==='bm'?'en':'bm']}</p></div>
    </div>
    <fieldset><legend className="sr-only">{q.text[language]}</legend>
     {LIKERT_OPTIONS.map(o=><label key={o.value}>
      <input type="radio" name={q.id} value={o.value} checked={answers[q.id]===o.value} disabled={busy} onChange={()=>save({...answers,[q.id]:o.value},position)}/>
      <b>{o.value}</b><span>{o.text[language]}</span>{answers[q.id]===o.value&&<CheckCircle2 aria-hidden/>}
     </label>)}
    </fieldset>
    <div className="ca-actions">
     <button disabled={busy||position===0} onClick={()=>move(position-1)}><ArrowLeft/>{t('Sebelumnya','Previous')}</button>
     <small role="status">{busy?t('Menyimpan…','Saving…'):saved?t('Disimpan','Saved'):''}</small>
     <button className="ca-gold" disabled={busy} onClick={()=>move(position+1)}>{position===14?t('Semak Jawapan','Review Answers'):t('Seterusnya','Next')}<ArrowRight/></button>
    </div>
   </>:<div className="ca-review"><h2 tabIndex="-1" ref={heading}>{t('Sedia untuk dihantar?','Ready to submit?')}</h2>
    <p>{t('Semak jawapan anda. Keputusan yang dihantar tidak akan ditulis ganti.','Review your answers. Submitted results will not be overwritten.')}</p>
    {V2_QUESTIONS.map((question,i)=><article key={question.id}><p>{i+1}. {question.text[language]}</p><strong>{LIKERT_OPTIONS.find(o=>o.value===answers[question.id])?.text[language]||t('Belum dijawab','Not answered')}</strong> <button disabled={busy} onClick={()=>save(answers,i)}>{t('Ubah','Edit')} {i+1}</button></article>)}
    <div className="ca-actions"><button disabled={busy} onClick={()=>save(answers,14)}>{t('Sebelumnya','Previous')}</button><button className="ca-gold" disabled={busy||completed!==15} onClick={submit}>{t('Hantar Penilaian','Submit Assessment')}</button></div>
   </div>}
   <div className="ca-themes"><b>{t('Tema Penilaian','Assessment Themes')}</b>{V2_FIELDS.map(f=>{const Symbol=icons[f];return <span key={f}><Symbol/>{scopeName(f,language)}</span>;})}</div>
  </section>
  <aside>
   <section className="ca-card"><h2><Target/>{t('Kemajuan Penilaian','Assessment Progress')}</h2>
    {!attempt&&draft?<p>{t('Draf disimpan. Sambung untuk melihat kemajuan.','Draft saved. Continue to see your progress.')}</p>:<><p>{completed}/15 {t('soalan dijawab','questions answered')}</p>
    <div className="ca-meter"><progress max="15" value={completed} aria-label={t('Soalan dijawab','Questions answered')}/>{percent}%</div></>}
   </section>
   <section className="ca-card ca-about"><h2><Info/>{t('Tentang Penilaian','About This Assessment')}</h2>
    <div>
     <p><ClipboardCheck/><span><b>{t('15 Soalan','15 Questions')}</b>{t('Pilih satu tahap bagi setiap soalan.','Choose one response per question.')}</span></p>
     <p><Save/><span><b>{t('Simpan Automatik','Automatic Saving')}</b>{t('Sambung draf anda kemudian.','Resume your draft at any time.')}</span></p>
     <p><Target/><span><b>{t('Keputusan Peribadi','Personalised Result')}</b>{t('Kenali minat, bukan ukuran kebolehan atau kelayakan.','Explore interests, not aptitude or eligibility.')}</span></p>
    </div>
    <img src={illustration('books')} alt=""/>
   </section>
  </aside>
 </>;
}
function storedResult(attempt){
 const snapshot=attempt.analysis?.questionnaireSnapshot;
 return {analysis:attempt.analysis,assessmentDate:attempt.completedAt,questions:(snapshot?.questions||V2_QUESTIONS).map(q=>({id:q.id,text:q.text,value:attempt.answers[q.id],answer:(snapshot?.options||LIKERT_OPTIONS).find(o=>o.value===attempt.answers[q.id])?.text}))};
}
export default function CareerAssessment(){
 const {token}=useAuth(),[search,setSearch]=useSearchParams(),id=search.get('attempt'),hash=useLocation().hash,historyMode=search.get('view')==='history'||hash==='#assessment-history';
 const [query,setQuery]=useState(''),[oldest,setOldest]=useState(false);
 const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [data,setData]=useState(null),[attempts,setAttempts]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[reload,setReload]=useState(0);
 const lock=useRef(false),heading=useRef(null),request=useRef(0);
 const attempt=data?.attempt?.id===id&&!historyMode?data.attempt:null,position=attempt?.position||0,answers=attempt?.answers||{},completed=V2_QUESTIONS.filter(q=>validLikert(answers[q.id])).length,q=V2_QUESTIONS[position];
 useEffect(()=>{const n=++request.current;setLoading(true);setError('');setSaved(false);setData(null);
  Promise.all([api('/student/assessments',{token}),id?api('/student/assessments/'+id+(historyMode?'/history':''),{token}):null]).then(async([list,value])=>{
   if(value?.attempt?.completedAt&&value.attempt.questionnaireVersion!==V2_VERSION)value=await api('/student/assessments/'+id+'/history',{token});
   if(request.current===n){setAttempts(list.attempts);setData(value);}
  }).catch(e=>{if(request.current===n){if(e.code==='ASSESSMENT_RETIRED')setSearch({},{replace:true});else setError(e.code||'NETWORK');}}).finally(()=>{if(request.current===n)setLoading(false);});
  return()=>{request.current++;};
 },[id,historyMode,token,reload]);
 useEffect(()=>{if(loading)return;
  heading.current?.focus({preventScroll:true});
  if(attempt?.completedAt)document.querySelector('.ca-page')?.scrollIntoView({block:'start'});
  else if(window.innerWidth<=1100&&data?.historyResult)document.querySelector('.ca-detail,.assessment-history-result')?.scrollIntoView({block:'start'});
  else if(heading.current?.getBoundingClientRect().top<80)heading.current.scrollIntoView({block:'center'});},[position,loading,attempt?.completedAt]);
 async function run(work){if(lock.current)return;lock.current=true;setBusy(true);setError('');setSaved(false);const n=request.current;try{const result=await work();if(request.current===n&&result){setData(result);setSaved(true);}}catch(e){if(request.current===n)setError(e.code||'NETWORK');}finally{lock.current=false;setBusy(false);}}
 const start=()=>run(async()=>{const result=await api('/student/assessments',{token,method:'POST',body:{}});setSearch({attempt:result.attempt.id});setReload(n=>n+1);return result;});
 const save=(values,pos)=>run(()=>api('/student/assessments/'+id,{token,method:'PUT',body:{answers:values,position:pos,revision:attempt.revision}}));
 const move=next=>{if(next>position&&!validLikert(answers[q?.id])){setError('REQUIRED');return;}save(answers,next);};
 const submit=()=>{if(completed!==15){setError('REQUIRED');return;}run(async()=>{
  const generation=request.current;
  const result=await api('/student/assessments/'+id+'/submit',{token,method:'POST',body:{revision:attempt.revision}});
  if(request.current===generation)setAttempts(list=>[result.attempt,...list.filter(a=>a.id!==id)]);
  return result;
 });};
 const version=attempt?.questionnaireVersion||data?.historyResult?.questionnaireVersion;
 const draft=attempts.find(a=>!a.completedAt&&a.questionnaireVersion===V2_VERSION),errorText={
  REQUIRED:t('Jawab soalan ini sebelum meneruskan. Semua 15 jawapan diperlukan untuk menghantar.','Answer this question before continuing. All 15 answers are required to submit.'),
  INVALID_ANSWERS:t('Pilih satu jawapan sah antara 1 hingga 5 bagi setiap soalan.','Select one valid response from 1 to 5 for each question.'),
  STALE_ATTEMPT:t('Percubaan ini berubah dalam tab lain atau sudah dihantar. Muat semula.','This attempt changed in another tab or was submitted. Reload it.'),
  NOT_FOUND:t('Percubaan tidak dijumpai dalam akaun anda.','Attempt not found in your account.'),
  VERSION_UNAVAILABLE:t('Rekod penilaian ini tidak tersedia.','This assessment record is unavailable.')
 };
 const records=attempts.filter(a=>a.completedAt);
 const latest=records.find(a=>a.questionnaireVersion===V2_VERSION);
 const tab=historyMode||data?.historyResult?'history':attempt?.completedAt||search.get('view')==='result'?'result':'questions';
 const historyLink=a=>a?'?attempt='+a.id+'&view=history':'?view=history';
 const resultLink=latest?'?attempt='+latest.id:'?view=result';
 const title=a=>a.questionnaireVersion===V2_VERSION?a.analysis?.primaryTies?.map(f=>scopeName(f,language)).join(' · '):CATEGORY_NAMES[a.analysis?.primary]?.[language];
 const filtered=records.filter(a=>[title(a),dateLabel(a.completedAt,language),a.attemptNumber].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 if(oldest)filtered.reverse();
 const nav=<nav aria-label={t('Penilaian Kerjaya','Career Assessment')}>
  {[
   ['questions',draft?'?attempt='+draft.id:'/student/career-assessment',Pencil,t('Jawab Soalan','Answer Questions')],
   ['result',resultLink,ChartNoAxesColumnIncreasing,t('Lihat Keputusan','View Result')],
   ['history',historyLink(records[0]),Archive,t('Simpan & Sejarah','Save & History')]
  ].map(([key,url,Icon,text])=><Link key={key} aria-current={key===tab?'page':undefined} to={url}><Icon/>{text}</Link>)}
 </nav>;
 const selected=data?.historyResult?.id===id?data.historyResult:null;
 return <div className={'ca-page ca-'+tab} lang={language==='bm'?'ms':'en'}>
  <AssessmentBanner tab={tab} t={t}/>
  {error&&<p role="alert">{errorText[error]||t('Permintaan gagal. Jawapan terakhir yang berjaya disimpan kekal tersedia.','Request failed. Your last successfully saved answers remain available.')} <button onClick={()=>setReload(n=>n+1)}>{t('Muat semula','Reload')}</button></p>}
  <div className="ca-layout">
   {nav}
   {loading?<p role="status">{t('Memuatkan…','Loading…')}</p>:tab==='history'?<div className="ca-pair" id="assessment-history">
    <section className="ca-card ca-records">
     <h2><Archive/>{t('Sejarah Penilaian','Assessment History')}</h2>
     {records.length>0&&<div className="ca-search">
      <label><Search/><input type="search" aria-label={t('Cari penilaian','Search assessments')} placeholder={t('Cari penilaian…','Search saved assessments…')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <select aria-label={t('Susun','Sort')} value={oldest?'asc':'desc'} onChange={e=>setOldest(e.target.value==='asc')}><option value="desc">{t('Terkini dahulu','Newest First')}</option><option value="asc">{t('Terlama dahulu','Oldest First')}</option></select>
     </div>}
     {!filtered.length&&<p>{records.length?t('Tiada padanan.','No matching assessments.'):t('Belum ada penilaian lengkap.','No completed assessments yet.')}</p>}
     {filtered.map(a=><Link to={historyLink(a)} key={a.id} aria-current={selected?.id===a.id?'true':undefined}>
      <FileText/><span>{dateLabel(a.completedAt,language)}<b>{title(a)||t('Keputusan terdahulu','Previous result')}</b></span>
      <small>{a.questionnaireVersion===V2_VERSION?'15 '+t('soalan','questions'):'#'+a.attemptNumber}</small><ChevronRight/>
     </Link>)}
    </section>
    {selected?version===V2_VERSION?<InterestV2Results result={selected} history language={language} onRetake={start} busy={busy}/>:<AssessmentHistoryResult result={selected} language={language} heading={heading}/>:
     !error&&<section className="ca-card ca-empty">{records.length?<Link to={historyLink(records[0])}>{t('Lihat rekod terkini','View latest record')}</Link>:<button className="ca-gold" onClick={start} disabled={busy}>{t('Jawab Soalan','Answer Questions')}</button>}</section>}
   </div>:tab==='result'?attempt?.completedAt?<InterestV2Results result={storedResult(attempt)} language={language} onRetake={start} busy={busy}/>:
    <section className="ca-card ca-empty">{latest?<Link to={resultLink}>{t('Lihat Keputusan','View Result')}</Link>:t('Lengkapkan penilaian untuk melihat keputusan anda.','Complete an assessment to see your results.')}</section>:
    (!id||attempt)&&<Questions {...{attempt,q,position,completed,answers,move,save,submit,start,busy,draft,language,t,heading,saved}}/>}
  </div>
 </div>;
}
