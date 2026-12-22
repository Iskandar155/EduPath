import {Compass} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {V2_VERSION,V2_QUESTIONS,LIKERT_OPTIONS,V2_THEMES,validLikert} from '../shared/assessmentV2.js';
import {scopeName} from '../shared/studentScope.js';
import {CATEGORY_NAMES} from '../shared/assessment.js';
import AssessmentHistoryResult from './AssessmentHistoryResult';
import {CourseChoices,useCoursePreviewCapability} from './CoursePreviewEntry';
import './assessment.css';
import './interest-v2.css';

export function InterestV2Results({result,language,onRetake,busy=false}){
 const {token}=useAuth()||{};
 const capability=useCoursePreviewCapability(token);
 const t=(bm,en)=>language==='bm'?bm:en,a=result.analysis,top=a?.primaryTies||[];
 return <section className="interest-v2-result" data-interest-results>
  <section className="panel career-panel"><h2>{t('Keputusan Minat Kerjaya','Career Interest Results')}</h2><p>{new Date(result.assessmentDate).toLocaleString(language==='bm'?'ms-MY':'en-MY')}</p>
   <h3>{top.length>1?t('Bidang minat teratas — seri','Top interest fields — tied'):t('Bidang minat teratas','Top interest field')}</h3>
   <p className="v2-top-fields">{top.length?top.map(f=>scopeName(f,language)).join(' · '):t('Keputusan tersimpan tidak tersedia.','Saved results unavailable.')}</p>
   <p>{t('Skor minat = (skor mentah ÷ 15) × 100 bagi setiap bidang secara berasingan. Ini minat yang anda nyatakan, bukan ujian kebolehan profesional, kelayakan akademik atau kebarangkalian kemasukan/kejayaan.','Interest score = (raw score ÷ 15) × 100, independently for each field. These are your expressed interests, not professional aptitude, academic eligibility or admission/success probabilities.')}</p>
   <p className="muted">{t('Neutral bagi semua tiga soalan menghasilkan 60%; sangat tidak setuju menghasilkan 20%. Skor lima bidang tidak perlu berjumlah 100%. Kedudukan teratas tidak semestinya menunjukkan minat yang kuat.','Neutral on all three questions gives 60%; strongly disagree gives 20%. The five scores do not need to total 100%. A top rank does not necessarily mean strong interest.')}</p>
   <div className="career-chart interest-ladder">{(a?.ranking||[]).map(row=><div className="career-bar-row" key={row.category} data-interest-field={row.category}>
    <div><strong>{row.rank}. {scopeName(row.category,language)} {row.tied?t('(seri)','(tie)'):''}</strong><span>{Number.isFinite(row.percentage)?row.percentage.toLocaleString(language==='bm'?'ms-MY':'en-MY',{maximumFractionDigits:1})+'%':'—'} · {row.score}/15</span></div>
    <progress max="100" value={row.percentage} aria-label={scopeName(row.category,language)+' '+t('skor minat','interest score')}/>
    <p>{V2_THEMES[row.category]?.[language]}</p>
   </div>)}</div>
  </section>
  {capability.loading?null:capability.error?<Link to="/student/roadmap">{t('Buka Roadmap','Open Roadmap')}</Link>:
   capability.enabled?<CourseChoices t={t}/>:<section className="panel career-panel"><h2>{t('Bidang untuk diterokai seterusnya','Fields to explore next')}</h2><p>{t('Anda boleh meneroka mana-mana bidang. Pilihan ini tidak mengubah arah akademik anda.','You can explore any field. Your choice does not change your academic direction.')}</p>
   <div className="career-actions">{top.map(f=><Link className="button outline" key={f} to={'/student/roadmap?interest='+f}>{scopeName(f,language)}</Link>)}<Link className="button primary" to="/student/roadmap">{t('Buka Roadmap','Open Roadmap')}</Link></div>
  </section>}
  <details className="panel career-panel"><summary>{t('15 jawapan yang disimpan — baca sahaja','15 saved answers — read only')}</summary>{(result.questions||[]).map((q,i)=><article className="career-review" key={q.id}><h3>{i+1}. {q.text?.[language]||t('Teks tidak tersedia','Text unavailable')}</h3><p>{q.value} · {q.answer?.[language]||t('Jawapan tidak tersedia','Answer unavailable')}</p></article>)}</details>
  <div className="career-actions"><Link className="button outline" to="/student/career-assessment#assessment-history">{t('Sejarah Penilaian','Assessment History')}</Link>{onRetake&&<button className="button" disabled={busy} onClick={onRetake}>{t('Ambil Penilaian Semula','Retake Assessment')}</button>}</div>
 </section>;
}
function storedResult(attempt){
 const snapshot=attempt.analysis?.questionnaireSnapshot;
 return {analysis:attempt.analysis,assessmentDate:attempt.completedAt,questions:(snapshot?.questions||V2_QUESTIONS).map(q=>({id:q.id,text:q.text,value:attempt.answers[q.id],answer:(snapshot?.options||LIKERT_OPTIONS).find(o=>o.value===attempt.answers[q.id])?.text}))};
}
export default function CareerAssessment(){
 const {token}=useAuth(),[search,setSearch]=useSearchParams(),id=search.get('attempt'),historyMode=search.get('view')==='history';
 const [language,setLanguage]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 const [data,setData]=useState(null),[attempts,setAttempts]=useState([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false),[reload,setReload]=useState(0);
 const lock=useRef(false),heading=useRef(null),request=useRef(0);
 const attempt=data?.attempt,position=attempt?.position||0,answers=attempt?.answers||{},completed=V2_QUESTIONS.filter(q=>validLikert(answers[q.id])).length,q=V2_QUESTIONS[position];
 useEffect(()=>{const n=++request.current;setLoading(true);setError('');setData(null);
  Promise.all([api('/student/assessments',{token}),id?api('/student/assessments/'+id+(historyMode?'/history':''),{token}):null]).then(async([list,value])=>{
   if(value?.attempt?.completedAt&&value.attempt.questionnaireVersion!==V2_VERSION)value=await api('/student/assessments/'+id+'/history',{token});
   if(request.current===n){setAttempts(list.attempts);setData(value);}
  }).catch(e=>{if(request.current===n){if(e.code==='ASSESSMENT_RETIRED')setSearch({},{replace:true});else setError(e.code||'NETWORK');}}).finally(()=>{if(request.current===n)setLoading(false);});
  return()=>{request.current++;};
 },[id,historyMode,token,reload]);
 useEffect(()=>{if(!loading)heading.current?.focus();},[position,loading,attempt?.completedAt]);
 async function run(work){if(lock.current)return;lock.current=true;setBusy(true);setError('');setSaved(false);const n=request.current;try{const result=await work();if(request.current===n&&result){setData(result);setSaved(true);}}catch(e){if(request.current===n)setError(e.code||'NETWORK');}finally{lock.current=false;setBusy(false);}}
 const start=()=>run(async()=>{const result=await api('/student/assessments',{token,method:'POST',body:{}});setSearch({attempt:result.attempt.id});setReload(n=>n+1);return result;});
 const save=(values,pos)=>run(()=>api('/student/assessments/'+id,{token,method:'PUT',body:{answers:values,position:pos,revision:attempt.revision}}));
 const move=next=>{if(next>position&&!validLikert(answers[q?.id])){setError('REQUIRED');return;}save(answers,next);};
 const submit=()=>{if(completed!==15){setError('REQUIRED');return;}run(()=>api('/student/assessments/'+id+'/submit',{token,method:'POST',body:{revision:attempt.revision}}));};
 const version=attempt?.questionnaireVersion||data?.historyResult?.questionnaireVersion;
 const draft=attempts.find(a=>!a.completedAt&&a.questionnaireVersion===V2_VERSION),errorText={
  REQUIRED:t('Jawab soalan ini sebelum meneruskan. Semua 15 jawapan diperlukan untuk menghantar.','Answer this question before continuing. All 15 answers are required to submit.'),
  INVALID_ANSWERS:t('Pilih satu jawapan sah antara 1 hingga 5 bagi setiap soalan.','Select one valid response from 1 to 5 for each question.'),
  STALE_ATTEMPT:t('Percubaan ini berubah dalam tab lain atau sudah dihantar. Muat semula.','This attempt changed in another tab or was submitted. Reload it.'),
  NOT_FOUND:t('Percubaan tidak dijumpai dalam akaun anda.','Attempt not found in your account.'),
  VERSION_UNAVAILABLE:t('Rekod penilaian ini tidak tersedia.','This assessment record is unavailable.')
 };
 return <div className="career-module interest-v2" lang={language==='bm'?'ms':'en'}>
  <header className="career-header"><div><h1>{t('Penilaian Kerjaya','Career Assessment')}</h1><p>{data?.historyResult&&version!==V2_VERSION?t('Keputusan terdahulu yang disimpan — baca sahaja.','Your previously saved results — read only.'):t('15 soalan ringkas untuk mengenali minat anda.','15 short questions to explore your interests.')}</p></div><div className="career-language">{['bm','en'].map(l=><button key={l} onClick={()=>setLanguage(l)} aria-pressed={l===language}>{l==='bm'?'Bahasa Melayu':'English'}</button>)}</div></header>
  {error&&<p role="alert" className="form-error">{errorText[error]||t('Permintaan gagal. Jawapan terakhir yang berjaya disimpan kekal tersedia. Cuba muat semula.','Request failed. Your last successfully saved answers remain available. Try reloading.')} <button className="button outline" onClick={()=>setReload(n=>n+1)}>{t('Muat semula','Reload')}</button></p>}
  <p role="status" className="career-save-state">{busy?t('Menyimpan…','Saving…'):saved?t('Disimpan dalam pangkalan data.','Saved to the database.'):''}</p>
  {loading?<p role="status">{t('Memuatkan…','Loading…')}</p>:!id?<>
   <section className="panel career-panel discovery"><div className="compass" aria-hidden><Compass strokeWidth={1}/></div><h2>{t('Kenali minat anda','Discover Your Interests')}</h2><p>{t('Pilih tahap persetujuan anda. Tiada jawapan betul atau salah. Jawapan disimpan semasa anda menjawab.','Choose how much you agree. There are no right or wrong answers. Responses are saved as you answer.')}</p><p>{t('Ini bukan ujian kebolehan atau kelayakan akademik.','This is not an aptitude or academic eligibility test.')}</p>
    <button className="button" disabled={busy||!!error} onClick={start}>{draft?t('Sambung Penilaian','Continue Assessment'):t('Mula Penilaian Kerjaya','Start Career Assessment')}</button></section>
   <section className="panel career-panel" id="assessment-history"><h2>{t('Sejarah Penilaian','Assessment History')}</h2>{!attempts.some(a=>a.completedAt)&&<p>{t('Belum ada percubaan.','No attempts yet.')}</p>}
    {attempts.filter(a=>a.completedAt).map(a=><div className="career-history-row" key={a.id}><div><strong>{t('Penilaian','Assessment')} {a.attemptNumber}</strong>{a.questionnaireVersion!==V2_VERSION&&<small>{t('Keputusan terdahulu','Previous result')}</small>}<small>{new Date(a.completedAt||a.createdAt).toLocaleString(language==='bm'?'ms-MY':'en-MY')}</small>{a.completedAt&&<small>{a.questionnaireVersion===V2_VERSION?(a.analysis?.primaryTies||[]).map(f=>scopeName(f,language)).join(' / '):CATEGORY_NAMES[a.analysis?.primary]?.[language]}</small>}</div><Link className="button outline" to={'?attempt='+a.id+(a.completedAt?'&view=history':'')}>{a.completedAt?t('Lihat Keputusan','View Result'):t('Sambung','Continue')}</Link></div>)}
   </section>
  </>:data?.historyResult?(version===V2_VERSION?<InterestV2Results result={data.historyResult} language={language} onRetake={start} busy={busy}/>:<><p className="career-notice">{t('Keputusan terdahulu — jawapan dan skor asal dikekalkan.','Previous results — original answers and scores preserved.')}</p><AssessmentHistoryResult result={data.historyResult} language={language} heading={heading}/></>):attempt?.completedAt?<InterestV2Results result={storedResult(attempt)} language={language} onRetake={start} busy={busy}/>:attempt?<>
   <section className="panel career-panel career-progress"><div><strong>{t('Kemajuan','Progress')}</strong><span>{completed}/15 · {Math.round(completed/15*100)}%</span></div><div className="question-path" aria-hidden>{V2_QUESTIONS.map((item,i)=>
     <span className={answers[item.id]?'answered':''} data-current={position===i} key={item.id}>{i+1}</span>)}</div>
    <progress max="15" value={completed} aria-label={t('Soalan dijawab','Questions answered')}/></section>
   {q?<section className="panel career-panel" data-v2-question={q.id}><p>{t('Soalan','Question')} {position+1}/15</p><h2 key={q.id} ref={heading} tabIndex="-1">{q.text[language]}</h2>
    <fieldset className="v2-likert"><legend className="sr-only">{q.text[language]}</legend>{LIKERT_OPTIONS.map(o=><label className={'career-option '+(answers[q.id]===o.value?'is-selected':'')} key={o.value}><input type="radio" name={q.id} value={o.value} checked={answers[q.id]===o.value} disabled={busy} onChange={()=>save({...answers,[q.id]:o.value},position)}/><span>{o.value} · {o.text[language]}</span></label>)}</fieldset>
    <div className="career-actions"><button className="button outline" disabled={busy||position===0} onClick={()=>move(position-1)}>{t('Sebelumnya','Previous')}</button><button className="button" disabled={busy} onClick={()=>move(position+1)}>{position===14?t('Semak Jawapan','Review Answers'):t('Seterusnya','Next')}</button></div>
   </section>:<section className="panel career-panel"><h2 tabIndex="-1" ref={heading}>{t('Sedia untuk dihantar?','Ready to submit?')}</h2><p>{t('Semak jawapan anda. Keputusan yang dihantar tidak akan ditulis ganti.','Review your answers. Submitted results will not be overwritten.')}</p>{V2_QUESTIONS.map((question,i)=><div className="career-review" key={question.id}><p>{i+1}. {question.text[language]}</p><strong>{LIKERT_OPTIONS.find(o=>o.value===answers[question.id])?.text[language]||t('Belum dijawab','Not answered')}</strong> <button className="button outline" disabled={busy} onClick={()=>save(answers,i)}>{t('Ubah','Edit')} {i+1}</button></div>)}<div className="career-actions"><button className="button outline" disabled={busy} onClick={()=>save(answers,14)}>{t('Sebelumnya','Previous')}</button><button className="button" disabled={busy||completed!==15} onClick={submit}>{t('Hantar Penilaian','Submit Assessment')}</button></div></section>}
   <Link to="/student/career-assessment">{t('Kembali ke sejarah','Back to history')}</Link>
  </>:null}
 </div>;
}
