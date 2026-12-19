import {useState} from 'react';
import {BookOpen, CalendarDays, ChevronDown, Clock, ExternalLink, GraduationCap, Layers, MapPin, NotebookText} from 'lucide-react';
import {qualificationRouteName,officialCourseSource} from '../shared/courseRoadmapPresentation.js';
import {bookNotes,revisionAdvice} from '../shared/planningText.js';
import {admissionFor,AdmissionStatus} from './AdmissionNote';
import {AdditionalConditions,RequirementRecord} from './ProgrammeRequirementsViewer';
import {requirementHighlights} from './requirementSummary.js';
import {MissingEvidence,experimentLabel,evidenceName} from './CoursePreview';

export function Disclosure({label,children,className='',...props}){
  const [open,setOpen]=useState(false);
  return <details className={'ur-panel '+className} onToggle={e=>setOpen(e.currentTarget.open)} {...props}>
    <summary aria-expanded={open}><span>{label}</span><ChevronDown size={16} aria-hidden/></summary>
    {children}
  </details>;
}

function Overview({facts,t}){
  const text=[...new Set([facts.description,facts.structure].filter(v=>typeof v==='string'&&v.trim()))].join('\n\n');
  const [expanded,setExpanded]=useState(false);
  if(!text)return null;
  const long=text.length>240||text.split('\n').length>4;
  const snippet=text.trim().split('\n').slice(0,3).join(' ').slice(0,220);
  const preview=snippet.replace(/\s+\S*$/,'').trimEnd()||snippet;
  return <section className="ur-section">
    <h3><BookOpen size={17} aria-hidden/>{t('Gambaran keseluruhan','Overview')}</h3>
    <p className="ur-description">{!long||expanded?text:preview+'…'}</p>
    {long&&<button className="ur-read" type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded?t('Tunjuk kurang','Show less'):t('Baca lagi','Read more')}</button>}
  </section>;
}

function Facts({offering:o,t,stream}){
  const facts=o.facts||{};
  const items=[
    [MapPin,t('Kampus','Campus'),facts.campus],
    [Layers,t('Mod pengajian','Study mode'),facts.studyMode],
    [Clock,t('Tempoh','Duration'),facts.duration],
    [CalendarDays,t('Sesi rujukan','Reference session'),o.academicSession]
  ].filter(([, ,value])=>!stream||value);
  return items.length>0&&<dl className="ur-facts" data-facts-offering-id={o.offeringId}>
    {items.map(([Icon,label,value])=><div key={label}>
      <dt><Icon aria-hidden size={15}/>{label}</dt>
      <dd>{value||t('Tidak dinyatakan','Not specified')}</dd>
    </div>)}
  </dl>;
}

// Summarise only unconditional leaves in a single pathway. The full tree
// remains in RequirementRecord, including ALL, ANY and AT_LEAST branches.
function MissingSpecific({t}){
  return <p className="ur-missing-specific">{t('Syarat khusus program belum disahkan melalui sumber rasmi.',
    'Course-specific requirements have not yet been verified using official sources.')}</p>;
}

const specific=r=>r.scope==='PROGRAMME_SPECIFIC';
function Pathway({route,records,t,provider,programme}){
  const course=records.filter(specific);
  const summary=requirementHighlights(course);
  const hints=[...summary.cgpa.map(x=>t('PNGK','CGPA')+' '+x.value+' ('+x.context+')'),
    ...summary.muet.map(x=>'MUET '+x.context+' '+x.value),
    ...summary.subjects.map(s=>s.qualification+' '+s.subject+' '+s.minimum)];
  const partial=records.some(r=>r.conditions?.completeness&&r.conditions.completeness!=='COMPLETE');
  // A shared note must apply verbatim to every record on this pathway.
  const notes=records[0].conditions?.additional;
  const sharedNotes=records.length>1&&!!notes?.length&&records.every(({conditions})=>
    conditions?.additional?.length===notes.length&&notes.every((n,i)=>n===conditions.additional[i]));
  return <Disclosure data-requirement-route={route} label={<>{qualificationRouteName(route,t)}
    {hints.length>0&&<small>{t('Sorotan minimum','Minimum highlights')}: {hints.slice(0,2).join(' · ')}</small>}</>}>
    {partial&&<p>{t('Maklumat separa. Semak syarat lengkap dalam sumber rasmi.','Partial information. Check the full conditions at the official source.')}</p>}
    {!course.length&&<MissingSpecific t={t}/>}
    {[...course,...records.filter(r=>!specific(r))].map(r=><RequirementRecord key={r.id} requirement={r} provider={provider} t={t}
      grouped programme={programme} sharedNotes={sharedNotes}/>)}
    {sharedNotes&&<AdditionalConditions notes={notes} t={t}/>}
  </Disclosure>;
}

// Deduplicate only within this offering. PDF page fragments, different
// campuses and linked degrees must not inherit one another's evidence.
function Sources({p,o,ml,records,notes,provider,linked,t}){
  const urls=new Map();
  function add(value,label){
    const url=officialCourseSource(value,provider);
    if(!url)return;
    if(!urls.has(url))urls.set(url,new Set());
    if(label)urls.get(url).add(label);
  }
  for(const r of records)add(r.sourceUrl,qualificationRouteName(r.qualificationRoute,t));
  notes.forEach(({url},i)=>add(url,t('Nota ','Note ')+(i+1)));
  if(!linked){
    add(o.source?.url,o.source?.title||t('Penawaran','Offering'));
    for(const src of ml?.sources||[])add(src.url,src.locator);
    for(const url of p.guidance?.sources||[])add(url,t('Rujukan bidang','Field guidance'));
  }
  return <Disclosure className="ur-sources" label={t('Sumber rasmi dan nota pengesahan','Official sources and verification notes')}>
    {!linked&&<p>#{o.offeringId} · {evidenceName(o.verificationStatus,t)}</p>}
    {Array.from(urls,([url,labels])=>{
      const {hostname,hash}=new URL(url);
      const page=hash.match(/^#page=(\d+)$/)?.[1];
      return <div key={url} className="ur-source">
        <a href={url} target="_blank" rel="noreferrer">{hostname}{page&&t(' · hlm. ',' · p. ')+page}<ExternalLink size={13} aria-hidden/></a>
        <small>{[...labels].join(' · ')}</small>
      </div>;
    })}
    {!urls.size&&<p>{t('Tiada pautan rasmi tersedia.','No official link available.')}</p>}
    {!linked&&<>
      <p>{t('Sesi rujukan bukan pengesahan pengambilan semasa.','A reference session does not confirm the current intake.')}</p>
      {p.guidance?.reason&&<p lang="en">{p.guidance.reason}</p>}
      {ml?.topic&&<p>{t('Topik rujukan (andaian kajian)','Reference topic (research assumption)')}: {ml.topic}.{' '}
        {t('Liputan kurikulum separa. Semak kampus dan sesi.','Partial curriculum only. Check campus and session.')}</p>}
      <MissingEvidence offering={o} t={t} compact/>
    </>}
  </Disclosure>;
}

function Preparation({ml,o,abstention,t}){
  const plan=o.planning;
  return <section className="ur-section ur-practice">
    <h3><GraduationCap size={18} aria-hidden/>{t('Persediaan akademik','Academic preparation')}</h3>
    {ml?.ranked?<div data-prediction={ml.label}>
      <strong>{experimentLabel(ml.label,t)}</strong>
      {ml.equalPredictionCount>1&&<small>{t('Ramalan seri. Susunan bukan kelebihan.','Tied prediction. Display order is not a preference.')}</small>}
      {!plan?.subjects?.length&&<p>{ml.relevantRecordedGrades?.map(g=>g.subject+': '+g.grade).join(' · ')}</p>}
      <small>{t('Berdasarkan label sintetik, bukan keputusan kemasukan.','Based on synthetic labels, not an admission decision.')}</small>
    </div>:<p>{t('Rujukan tanpa ranking','Unranked reference')} · {abstention}</p>}
    {plan?.subjects?.length>0&&<p>{revisionAdvice(plan,t)}</p>}
  </section>;
}

export function DialogEvidence({p,o,route,ml,abstention,t,stream=false}){
  const provider=p.university?.code||p.provider?.code;
  const {review,records}=admissionFor({offering:o,provider,officialCode:p.officialCode,route});
  const notes=bookNotes(review?.reference,t);
  const pathways=new Map();
  for(const record of records){
    if(!pathways.has(record.qualificationRoute))pathways.set(record.qualificationRoute,[]);
    pathways.get(record.qualificationRoute).push(record);
  }
  const ordered=[...pathways].sort(([,a],[,b])=>Number(b.some(specific))-Number(a.some(specific)));
  return <div className="cp-requirements">
    <section className="ur-section">
      <div className="ur-heading">
        <h3><NotebookText size={17} aria-hidden/>{t('Syarat kemasukan','Admission requirements')}</h3>
        {(review||!records.length)&&<AdmissionStatus review={review} t={t}/>}
      </div>
      <p>{pathways.size>1&&t('Pilih satu laluan untuk disemak. ','Review one entry pathway at a time. ')}
        {t('Gred Tingkatan 3 tidak menentukan kelayakan masuk.','Form 3 grades do not determine admission eligibility.')}</p>
      {!ordered.length&&<MissingSpecific t={t}/>}
      {ordered.map(([key,items],index)=><div key={key}>
        {index===1&&<h4 className="ur-alternatives">{t('Laluan kemasukan alternatif','Alternative entry pathways')}</h4>}
        <Pathway route={key} records={items} provider={provider} programme={p} t={t}/>
      </div>)}
      {notes.length>0&&<Disclosure className="ur-notes" label={t('Nota panduan kemasukan','Admission guide notes')}>
        <ol>{notes.map(({label},i)=><li key={i}>{label}</li>)}</ol>
      </Disclosure>}
      {review?.status==='PARTIALLY_VERIFIED'&&<small>{t('Sahkan syarat am dan khas mengikut kampus, mod dan sesi.','Confirm general and specific conditions for your campus, mode and session.')}</small>}
    </section>
    {!route&&(!stream||o.planning?.subjects?.length>0)&&<Preparation {...{ml,o,abstention,t}}/>}
    <Sources {...{p,o,ml,records,notes,provider,t}} linked={!!route}/>
  </div>;
}

export function Offering({p,o,t,preference,onPrefer,ml,abstention,stream=false}){
  const preferred=preference?.programmeId===p.programmeId&&preference.offeringId===o.offeringId;
  return <section className="ur-offer" data-offer={o.offeringId}>
    <Facts offering={o} t={t} stream={stream}/>
    <Overview facts={o.facts||{}} t={t}/>
    <DialogEvidence {...{p,o,ml,abstention,t,stream}}/>
    {onPrefer?<button type="button" className="cp-button" aria-pressed={preferred}
      onClick={()=>onPrefer(preferred?null:{programmeId:p.programmeId,offeringId:o.offeringId})}>
      {preferred?t('Buang pilihan','Remove preference'):t('Jadikan pilihan','Mark as preferred')}</button>
      :preferred&&<strong>{t('Pilihan saya','My preference')}</strong>}
  </section>;
}
