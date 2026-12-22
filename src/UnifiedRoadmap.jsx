import {Trail} from './Explorer';
import {ArrowDown,Landmark,Signpost,MapPin,ArrowUpRight} from 'lucide-react';
import {useEffect, useState, useId, useLayoutEffect, useRef} from 'react';
import {Link} from 'react-router-dom';
import {api} from './api';
import {useAuth} from './auth';
import {useEducationLanguage} from './useEducationLanguage';
import {ACTIVE_STUDENT_FIELDS, scopeName} from '../shared/studentScope.js';
import {qualificationRouteName} from '../shared/courseRoadmapPresentation.js';
import {experimentLabel} from './CoursePreview';
import SchoolPreparation from './SchoolPreparation';
import {DialogEvidence,Disclosure,Offering} from './DialogOffering';
import JourneyStage from './JourneyStage';
import './unified-roadmap.css';

function prediction(p,o){
  if(o.programmeId!==p.programmeId)return null;
  return [o.prediction,p.experimental].find(ml=>ml?.recommendedOfferingId===o.offeringId);
}

function mainSite(p,preference){
  const preferred=p.programmeId===preference?.programmeId?preference.offeringId:null;
  return p.offerings.find(o=>o.offeringId===preferred)||
    p.offerings.find(o=>o.offeringId===p.experimental?.recommendedOfferingId)||
    p.offerings.find(o=>o.facts.campus&&(o.requirements?.length||o.planning?.admission?.reference))||p.offerings[0];
}

function CourseDialog({selection,degrees,field,preference,onPrefer,t,onDismiss}){
  const {p,trigger}=selection;
  const title=useId(), dialog=useRef(null), body=useRef(null);
  const [site,setSite]=useState(selection.site);
  const [,setLanguage]=useEducationLanguage();
  useLayoutEffect(()=>{
    const el=dialog.current, root=document.documentElement;
    const {scrollX,scrollY}=window;
    const {overflow,scrollbarGutter}=root.style;
    if(root.clientWidth<window.innerWidth)root.style.scrollbarGutter='stable';
    root.style.overflow='hidden';
    el.showModal();
    return ()=>{
      el.close();
      Object.assign(root.style,{overflow,scrollbarGutter});
      trigger.focus({preventScroll:true});
      window.scrollTo({left:scrollX,top:scrollY,behavior:'instant'});
    };
  },[trigger]);
  function containTab(e){
    if(e.key!=='Tab')return;
    const focusable=[...dialog.current.querySelectorAll('button:not(:disabled),select,a[href],summary,[tabindex="0"]')]
      .filter(el=>el.getClientRects().length);
    const first=focusable[0],last=focusable.at(-1);
    if(e.target===(e.shiftKey?first:last)){
      e.preventDefault();
      (e.shiftKey?last:first).focus();
    }
  }
  const level=levelName(p,t);
  const streams=[...(p.general||[]),...(p.national||[])];
  const r=p.reference;
  const degree=r&&degrees.find(d=>d.programmeId===r.programmeId);
  const linked=degree?.offerings.find(o=>o.offeringId===r.offeringId);
  const lang=t('bm','en');
  return <dialog className="ur-dialog" ref={dialog} aria-labelledby={title} aria-modal="true"
    onKeyDown={containTab} onCancel={e=>{e.preventDefault();onDismiss();}}>
    <header className="ur-dialog-bar">
      <button type="button" onClick={onDismiss}>{t('Tutup','Close')}</button>
      <span className="ur-kicker">{p.routeOnly?t('Laluan umum','General route'):level}</span>
      <div className="cp-languages">{['bm','en'].map(l=><button key={l} type="button" aria-pressed={l===lang}
        onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
    </header>
    <div className="ur-dialog-body" ref={body} tabIndex={0}>
      <div className="ur-programme">
        <h2 id={title}>{p.routeOnly?level:p.name}</h2>
        <p>{[!p.routeOnly&&(p.university?.name||p.provider?.name||p.university?.code||p.provider?.code),
          !p.routeOnly&&p.officialCode,scopeName(field,lang)].filter(Boolean).join(' · ')}</p>
      </div>
      {p.routeOnly?<section data-route-id={p.routeId||'route:'+p.level}>
        <p>{t('Laluan umum. Semak aliran yang sesuai. Kemasukan ke ijazah tidak dijamin.',
          'General route. Check the relevant stream. Degree admission is not guaranteed.')}</p>
        {streams.map(n=><Disclosure className="ur-stream" key={n.programmeId}
          label={[n.provider?.name||n.provider?.code,n.name,n.officialCode].filter(Boolean).join(' · ')}>
          {n.offerings.map(o=><Offering key={o.offeringId} p={n} o={o} t={t} stream abstention={reason(n.abstention,t)}/>)}
        </Disclosure>)}
        {!streams.length&&<p>{t('Tiada institusi atau syarat masuk tersendiri disahkan untuk laluan ini.',
          'No separate provider or entry conditions confirmed for this route.')}</p>}
        {linked&&<Disclosure className="ur-linked"
          label={[t('Syarat ijazah melalui laluan ini','Degree conditions via this route'),degree.name,'#'+linked.offeringId].join(' · ')}>
          <p>{[linked.facts.campus,linked.facts.studyMode,linked.academicSession].filter(Boolean).join(' · ')}</p>
          <DialogEvidence o={linked} route={p} p={degree} t={t}/>
        </Disclosure>}
      </section>:<>
        {p.offerings.length>1&&<label>{t('Penawaran dan kampus','Offering and campus')}
          <select value={site.offeringId} onChange={e=>{
            setSite(p.offerings.find(o=>String(o.offeringId)===e.target.value));
            body.current.scrollTop=0;
          }}>
            {p.offerings.map(o=><option key={o.offeringId} value={o.offeringId}>
              {[o.facts.campus,o.facts.studyMode,o.academicSession,'#'+o.offeringId].filter(Boolean).join(' · ')}
            </option>)}
          </select>
        </label>}
        <Offering key={site.offeringId} p={p} o={site} ml={prediction(p,site)} abstention={reason(p.abstention,t)} {...{t,preference,onPrefer}}/>
      </>}
    </div>
  </dialog>;
}

function levelName(p,t){
  return p.level==='BACHELOR_DEGREE'?t('Sarjana muda','Bachelor degree'):qualificationRouteName(p.level,t);
}

function Options({items,degrees,field,t,preference,onPrefer}) {
  const [selection,setSelection]=useState(null);
  return <>
    <div className="cp-courses">{items.map(p=>{
      const route=p.routeOnly;
      const main=route?null:mainSite(p,preference);
      const ml=main&&prediction(p,main);
      const selected=!route&&preference?.programmeId===p.programmeId;
      const routeId=route?(p.routeId||'route:'+p.level):undefined;
      return <article key={routeId||p.programmeId} data-course-id={p.programmeId} data-route-id={routeId}
        className={'cp-card'+(selected?' cp-selected':'')}>
        {route?<><small className="cp-university"><Signpost size={19} aria-hidden/>{t('Laluan umum','General route')}</small>
          <h4>{levelName(p,t)}</h4>
          <small>{[...new Set([...(p.general||[]),...(p.national||[])].map(n=>n.provider?.code))].join(' · ')}</small>
          <p>{t('Teroka pilihan kelayakan ini. Semak syarat setiap ijazah secara berasingan.',
            'Explore this qualification route. Check each degree’s conditions separately.')}</p>
        </>:<>
          <small className="cp-university"><Landmark size={18} aria-hidden/>{[levelName(p,t),p.university?.code||p.provider?.name,p.officialCode].filter(Boolean).join(' · ')}</small>
          <h4>{p.name}</h4>
          <small data-offer={main.offeringId}><MapPin size={14} aria-hidden/> {main.facts.campus||t('Kampus tidak dinyatakan','Campus unspecified')}
            {p.offerings.length>1&&' · '+p.offerings.length+t(' penawaran',' offerings')}</small>
          <small>{t('Bidang sepadan','Field match')} · {ml?.ranked?<strong data-prediction={ml.label}>{experimentLabel(ml.label,t)}</strong>:
            t('Rujukan tanpa ranking','Unranked reference')}</small>
          {ml?.equalPredictionCount>1&&<small>{t('Ramalan seri','Tied prediction')}</small>}
          {selected&&<strong>{t('Pilihan saya','My preference')}</strong>}
        </>}
        <button className="cp-button ur-view" type="button" aria-haspopup="dialog"
          onClick={e=>setSelection({p,site:main,trigger:e.currentTarget})}>{t('Lihat butiran','View Details')}<ArrowUpRight size={16} aria-hidden/></button>
      </article>;
    })}</div>
    {selection&&<CourseDialog {...{selection,degrees,field,preference,onPrefer,t}} onDismiss={()=>setSelection(null)}/>}
  </>;
}

function reason(code,t){
  const labels={
    MISSING_MAPPED_GRADES:['Gred berkaitan belum lengkap','Relevant grades incomplete'],
    COURSE_EVIDENCE_CHANGED:['Bukti telah berubah','Evidence has changed'],
    NO_COURSE_ACADEMIC_FEATURES:['Tiada profil akademik sepadan','No matching academic profile'],
    MODEL_UNAVAILABLE:['Model tidak tersedia','Model unavailable'],
    NO_OFFERING:['tiada penawaran','no offering'],IDENTITY_EVIDENCE:['bukti identiti','identity evidence'],
    campus:['kampus','campus'],duration:['tempoh','duration'],requirements:['syarat','requirements'],
    name:['nama','name'],university:['institusi','institution']
  };
  return t(...(labels[code]||['Tiada ramalan untuk penawaran ini','No prediction for this offering']));
}

function GroupInfo({s,t,onPage,post=false}){
  if(!s.coverage)return null;
  const total=post?s.coverage.postOptions:s.coverage.degrees;
  const ranking=post?s.postRanking:s.ranking;
  const page=(post?s.request.postPage:s.request.degreePage)||0;
  const pages=Math.ceil(total/3);
  return <>
    <p>{post?t('Pilihan','Options'):t('Program','Programmes')}: {total}
      {ranking && <> · {t('Program dengan ramalan','Programmes with predictions')}: {ranking.rankableProgrammes||0}</>}
      {pages>1 && <> · {t('Halaman','Page')} {page+1}/{pages}</>}
    </p>
    {ranking?.top3BoundaryTie && <small>{t('Seri merentasi tiga teratas. Urutan paparan sahaja.','The tie extends beyond three. Order within a tie is for display only.')}</small>}
    {onPage && pages>1 && <div className="career-actions">
      <button type="button" className="cp-button" onClick={()=>onPage(post,(page+1)%pages)}>
        {page+1===pages?t('Kembali ke awal','Back to first page'):t('Pilihan seterusnya','Next options')}
      </button>
      <small>{t('Menukar halaman menjana semula pelan dan mengosongkan pilihan belum disimpan.','Changing pages regenerates your plan and clears any unsaved preference.')}</small>
    </div>}
  </>;
}

export function UnifiedJourney({snapshot:s,t,explore=[],browseOnly=[],preference=s.preference,onPrefer,onPage}) {
  const [search,setSearch]=useState('');
  const filtered=explore.filter(p=>[p.name,p.nameBm,p.nameEn,p.officialCode,p.university?.code,p.university?.name,p.provider?.code,p.provider?.name,
    ...p.offerings.map(o=>o.facts.campus)].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const gaps=[...s.degrees,...s.postSpm.filter(p=>!p.routeOnly),...explore].flatMap(p=>p.offerings.flatMap(o=>{
    if(!o.planning)return [];
    const reasons=['campus','duration'].filter(k=>!o.facts[k]);
    if(!o.requirements?.length&&!o.planning.admission?.reference)reasons.push('requirements');
    return reasons.length?[{programmeId:p.programmeId,offeringId:o.offeringId,provider:p.university?.code||p.provider?.code,
      name:p.name,campus:o.facts.campus,reasons}]:[];
  }));
  const props={t,preference,onPrefer,degrees:s.degrees,field:s.selection.field};
  const predicted=[s.postRanking,s.ranking].some(r=>r?.modelInvoked&&r.rankableProgrammes>0);
  const chosen=[...s.postSpm,...s.degrees,...explore,s.preferredExtra].find(p=>preference && p?.programmeId===preference.programmeId);
  const ranked=s.degrees.some(p=>p.experimental?.ranked);
  return <article className="journey-plan unified-plan">
    <Trail t={t} interactive/>
    <JourneyStage step={1} title={t('Tingkatan 3','Form 3')} layer="form3">
      <h4>{scopeName(s.selection.field,t('bm','en'))} · {s.request.mode==='CUSTOM'?t('Pilihan sendiri','Custom selection'):t('Penilaian Kerjaya','Career Assessment')}</h4>
      {s.academicEvidence.results.length?<ul className="grade-strip">{s.academicEvidence.results.map((g,index)=>
        <li key={index}>{g.subjectName||g.subjectCode||'—'}: <strong>{g.grade||'—'}</strong></li>)}</ul>
        :<p>{t('Belum ada gred.','No grades recorded.')}</p>}
      <small>{t('Ini bukan keputusan SPM atau penilaian kelayakan.','These are not SPM results or an admission assessment.')}</small>
    </JourneyStage>
    <ArrowDown className="journey-arrow" aria-hidden/>
    <JourneyStage step={2} title={t('Persediaan Tingkatan 4 & 5','Form 4 & 5 preparation')} layer="preparation">
      <SchoolPreparation key={s.revision} snapshot={s} t={t}/>
    </JourneyStage>
    <ArrowDown className="journey-arrow" aria-hidden/>
    <JourneyStage step={3} title={<>{t('Selepas SPM','Post-SPM')}<span className="option-count">{t(' · Sehingga 3 pilihan',' · Up to 3 options')}</span></>} layer="postSpm">
      <p>{t('Pilihan berasingan, bukan langkah wajib. Tiada jaminan laluan ke mana-mana ijazah atau pemindahan kredit.','Separate alternatives, not compulsory steps. Progression to a particular degree and credit transfer are not guaranteed.')}</p>
      <small data-basis={predicted?'DECISION_TREE':'REFERENCE_ONLY'}>{predicted
        ?t('Decision Tree digunakan untuk program bertanda sahaja. Ramalan berasaskan label sintetik.','Decision Tree predictions use synthetic labels and apply only to marked programmes.')
        :t('Tiada ramalan untuk pelan ini. Gred, bukti program atau model mungkin tidak tersedia. Semua pilihan ialah rujukan tanpa ranking.',
          'No predictions for this plan. Grades, programme evidence or the model may be unavailable. All options are unranked references.')}</small>
      {predicted&&!s.postSpm.some(p=>p.experimental?.ranked)&&<small>{t('Pilihan selepas SPM di sini tidak diberi ranking.','These post-SPM options are unranked references.')}</small>}
      <GroupInfo {...{s,t,onPage}} post/>
      {(s.coverage?.postOptions??s.postSpm.length)<3 && <small>{t('Bukti katalog tidak mencukupi untuk tiga pilihan.','Insufficient catalogue evidence for three options.')}</small>}
      <Options items={s.postSpm} {...props}/>
    </JourneyStage>
    <ArrowDown className="journey-arrow" aria-hidden/>
    <JourneyStage step={4} title={<>{t('Sarjana Muda','Degree')}<span className="option-count">{t(' · Sehingga 3 program',' · Up to 3 programmes')}</span></>} layer="degrees">
      {ranked?<p>{t('Eksperimen FYP: andaian subjek dan label sintetik bagi penawaran bertanda sahaja. Ramalan khusus untuk kampus bertanda, bukan syarat rasmi atau keputusan kemasukan.','FYP experiment: subject assumptions and synthetic labels for marked offerings only. Predictions apply only to marked offerings, not official requirements or admission decisions.')}</p>
        :<p>{s.ranking && !s.ranking.modelInvoked && t('Tiada ramalan: semak gred, liputan dan ketersediaan model. ','No predictions: check grades, coverage and model availability. ')}{t('Rujukan katalog tanpa ranking akademik.','Catalogue references without academic ranking.')}</p>}
      <GroupInfo {...{s,t,onPage}}/>
      {(s.coverage?.degrees??s.degrees.length)<3 && <small>{t('Kurang daripada tiga program mempunyai bukti atau ramalan untuk paparan ini.','Fewer than three programmes have evidence or predictions for this view.')}</small>}
      <Options items={s.degrees} {...props}/>
    </JourneyStage>
    <ArrowDown className="journey-arrow" aria-hidden/>
    <JourneyStage step={5} title={t('Kerjaya Masa Hadapan','Future Career')} layer="careers">
      {s.careers.length?<><p>{t('Contoh sahaja, bukan jaminan pekerjaan.','Examples only, not guaranteed employment.')}</p>
        <ul>{s.careers.map((c,i)=><li key={i}><a href={c.sourceUrl} target="_blank" rel="noreferrer">{c.name}</a> · {c.programmeName}</li>)}</ul></>
        :<p>{t('Contoh kerjaya bersumber belum tersedia untuk ijazah ini.','Sourced career examples are unavailable for these degrees.')}</p>}
    </JourneyStage>
    {!!explore.length && <details className="cp-browse"><summary>{t('Teroka program lain','Explore other programmes')} ({explore.length})</summary>
      <label>{t('Cari program, kod, universiti atau kampus','Search programmes, codes, universities or campuses')}
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)}/>
      </label>
      {filtered.length?<Options items={filtered} {...props}/>:<p>{t('Tiada hasil carian','No matches')}</p>}
    </details>}
    {!!(browseOnly.length+gaps.length) && <details className="ur-incomplete">
      <summary>{t('Maklumat belum lengkap','Information gaps')} ({browseOnly.length+gaps.length})</summary>
      <ul>{[...browseOnly,...gaps].map(p=><li key={p.programmeId+':'+p.offeringId}>
        <strong>{p.provider} · {p.name}</strong> {p.offeringId && '#'+p.offeringId}
        {p.campus && ' · '+t('Rujukan','Reference')+': '+p.campus}
        <p>{gaps.includes(p)?t('Masih boleh dipilih','Still selectable'):t('Semakan sahaja','Browse only')} · {t('Belum lengkap','Missing')}: {p.reasons.map(r=>reason(r,t)).join(', ')}</p>
      </li>)}</ul>
    </details>}
    {s.preferredExtra && <Options items={[s.preferredExtra]} {...props}/>}
    {chosen && <p className="cp-notice">{t('Pilihan saya','My preference')}: {chosen.name} · {chosen.offerings.find(o=>o.offeringId===preference.offeringId)?.facts.campus} #{preference.offeringId}</p>}
  </article>;
}

function SavePlan({snapshot,explore,browseOnly,t,token,setPages}) {
  const [preference,prefer]=useState(null),[saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(null),[error,setError]=useState(null);
  async function save() {
    if(saving||saved)return;
    setSaving(true);setError(null);
    try{
      const result=await api('/student/course-recommendations/save',{token,method:'POST',
        body:{format:snapshot.version,request:snapshot.request,revision:snapshot.revision,preference}});
      setSaved(result.id);
    }catch(e){setError(e.status||500);}
    finally{setSaving(false);}
  }
  return <>
    <UnifiedJourney {...{snapshot,explore,browseOnly,t,preference}}
      onPage={saving?null:(post,n)=>setPages(old=>post?{...old,postPage:n}:{degreePage:n})} onPrefer={saving?null:p=>{prefer(p);setSaved(null);setError(null);}}/>
    <div className="career-actions">
      <button className="cp-button" disabled={saving||!!saved} onClick={save}>{saving?t('Menyimpan…','Saving…'):t('Simpan Roadmap','Save Roadmap')}</button>
      {saved?<Link to={'/student/roadmap/'+saved}>{t('Disimpan · Buka pelan dan PDF','Saved · Open plan and PDF')}</Link>
        :<small>{t('Pilihan program tidak wajib.','A preferred programme is optional.')}</small>}
    </div>
    {error && <p role="alert">{error===409?t('Bukti berubah. Jana semula.','Evidence changed. Generate again.'):t('Gagal menyimpan. Cuba lagi.','Could not save. Please retry.')}</p>}
  </>;
}

export default function UnifiedRoadmap({mode}){
  const {token}=useAuth(),[language,setLanguage]=useEducationLanguage();
  const t=(bm,en)=>language==='bm'?bm:en,custom=mode==='CUSTOM';
  const [field,setField]=useState(''),[reload,refresh]=useState(0);
  const [result,setResult]=useState(null);
  const [pages,setPages]=useState({});
  const key=JSON.stringify([mode,field,reload,pages]);
  useEffect(()=>{
    if(custom&&!field)return;
    let active=true;
    const request={mode,...pages,...(field?{selectedField:field}:{})};
    api('/student/course-recommendations/generate',{token,method:'POST',body:{format:'unified-v1',request}})
      .then(data=>{if(active)setResult({key,...data});})
      .catch(()=>{if(active)setResult({key,status:'ERROR'});});
    return ()=>{active=false;};
  },[key,token,custom,mode,field,pages]);
  const data=result?.key===key?result:null;
  const selection=data?.snapshot?.selection||data?.selection;
  return <div className="course-preview" lang={t('ms','en')}>
    <header className="cp-header"><h1>{t('Peta Laluan Pendidikan','Education Roadmap')}</h1>
      <div className="cp-languages">{['bm','en'].map(l=><button key={l} aria-pressed={language===l} onClick={()=>setLanguage(l)}>{l==='bm'?'Bahasa Melayu':'English'}</button>)}</div>
    </header>
    <Link to="/student/roadmap">{t('Kembali ke Peta Laluan Pendidikan','Back to Education Roadmap')}</Link>
    <section className="cp-controls route-builder">
      <h2>{custom?t('Bina Roadmap Sendiri','Create Custom Roadmap'):t('Daripada Penilaian Kerjaya','From Career Assessment')}</h2>
      {custom && <label>{t('Bidang pilihan','Chosen field')}
        <select value={field} onChange={e=>{setPages({});setField(e.target.value);}}>
          <option value="">{t('Pilih bidang','Choose a field')}</option>
          {ACTIVE_STUDENT_FIELDS.map(f=><option key={f} value={f}>{scopeName(f,language)}</option>)}
        </select>
      </label>}
      {!custom && selection?.topFields.length>1 && <fieldset className="cp-ties">
        <legend>{t('Minat tertinggi seri. Pilih satu bidang.','Equally highest-interest fields. Choose one.')}</legend>
        {selection.topFields.map(f=><label key={f}><input type="radio" name="interest-tie" checked={field===f} onChange={()=>{setPages({});setField(f);}}/>{scopeName(f,language)}</label>)}
      </fieldset>}
      <p className="ur-model-note">{t('Cadangan menggunakan model Decision Tree eksperimen bagi program yang disokong. Keputusan ini bertujuan membantu perancangan pendidikan dan tidak menentukan kelayakan kemasukan universiti.',
        'Recommendations use an experimental Decision Tree model where supported. Results are for educational planning and do not determine university admission.')}</p>
      <button className="cp-button" disabled={!data||data.status==='NEEDS_FIELD_SELECTION'} onClick={()=>{if(!custom&&data?.status==='ERROR')setField('');setPages({});refresh(n=>n+1);}}>
        {t('Jana Roadmap','Generate Roadmap')}</button>
    </section>
    {!data && (!custom||field) && <p role="status">{t('Menjana…','Generating…')}</p>}
    {data?.status==='ERROR' && <p role="alert">{t('Tidak dapat menjana pelan. Cuba jana semula.','Unable to generate a plan. Please try again.')}</p>}
    {['ASSESSMENT_REQUIRED','ASSESSMENT_UNAVAILABLE'].includes(data?.status) && <p className="cp-notice">
      {data.status==='ASSESSMENT_REQUIRED'?t('Lengkapkan Penilaian Kerjaya untuk mod ini. Anda masih boleh menggunakan mod pilihan sendiri.','Complete your Career Assessment for this mode. You can still use Custom mode.'):t('Keputusan tidak lengkap atau tidak sah. Ambil penilaian semula.','Incomplete or invalid result. Retake your assessment.')}
      {' '}<Link to="/student/career-assessment">{t('Penilaian Kerjaya','Career Assessment')}</Link></p>}
    {data?.snapshot && <SavePlan key={key} snapshot={data.snapshot} explore={data.explore} browseOnly={data.browseOnly} setPages={setPages} t={t} token={token}/>}
  </div>;
}
