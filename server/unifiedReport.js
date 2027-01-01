import {scopeName} from '../shared/studentScope.js';
import {aiGuidance} from '../shared/aiGuidance.js';
import {preparationGroups} from '../shared/schoolPreparation.js';
import {qualificationRouteName, officialCourseSource} from '../shared/courseRoadmapPresentation.js';

import {revisionAdvice,streamAdvice,admissionLabel,admissionRecords,bookNotes} from '../shared/planningText.js';
import {requirementPresentationTree,identifiableConditions} from '../shared/courseRoadmapPresentation.js';

function describe(n,t){
  if(n.children){
    const op=n.type==='ALL'?t('Semua','All'):n.type==='ANY'?t('Salah satu','Any'):t('Sekurang-kurangnya ','At least ')+n.count;
    return op+' ('+n.children.map(c=>describe(c,t)).join('; ')+')';
  }
  if(n.type==='DETAIL')return t('lihat teks penuh','see full text');
  if(n.type==='QUALIFICATION')return n.value;
  const kind={GRADE:n.subject,CREDITS:t('kredit','credits'),SUBJECT_COUNT:t('subjek','subjects'),CGPA:'CGPA',MUET:'MUET '+n.scale};
  return [n.qualification,n.count,kind[n.type],n.minimum].filter(x=>x!=null).join(' ');
}

// Print the saved evidence, never a live catalogue lookup or a second prediction.
export function writeUnifiedReport(doc,s,language='en'){
  const t=(bm,en)=>language==='bm'?bm:en;
  const text=(value,style='body',url=null)=>{
    const [size,color,bold]={
      heading:[14,'#154b80',true],title:[11,'#105f69',true],
      body:[10,'#263f56',false],note:[9,'#405c72',false]
    }[style];
    doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(size).fillColor(color);
    const options={lineGap:2,...(url?{link:url,underline:true}:{})};
    const reserve=style==='heading'?64:style==='title'?36:0;
    const height=doc.heightOfString(value,options)+reserve;
    if(height<=doc.page.height-doc.page.margins.top-doc.page.margins.bottom&&
       doc.y+height>doc.page.height-doc.page.margins.bottom)doc.addPage();
    doc.text(value,options).moveDown(style==='body' ? .3 : .4);
  };
  const level=p=>qualificationRouteName(p.level,t);
  const references=new Map();
  const programme=p=>{
    if(p.routeOnly){
      const r=p.reference;
      text(level(p)+' · '+t('Laluan kelayakan sahaja','Qualification route only'),'title');
      if(p.aiReason)text(aiGuidance(p,t),'note');
      if(p.general){
        text(t('Laluan umum, semak aliran berkaitan.','General pathway, check the relevant stream.'),'note');
        p.general.forEach(programme);
      }
      if(p.national){
        text(t('Aliran umum KPM, bukan padanan program khusus.','General KPM stream, not a specific programme match.'),'note');
        p.national.forEach(programme);
      }
      if(r)text(t('Lihat syarat ijazah bagi penawaran #','See degree conditions for offering #')+r.offeringId+
        (r.verified?t(' (disahkan)',' (verified)'):t(' (rujukan)',' (reference)')),'note',r.sources[0]);
      return;
    }
    const provider=p.university?.code||p.provider?.code;
    text([p.level==='BACHELOR_DEGREE'?null:level(p),provider,p.officialCode,p.name].filter(Boolean).join(' · '),'title');
    if(p.aiReason)text(aiGuidance(p,t),'note');
    if(p.guidance)text(t('Sumber panduan bidang','Field guidance source'),'note',officialCourseSource(p.guidance.sources[0],provider));
    for(const o of p.offerings){
      const records=admissionRecords(o,provider,p.officialCode);
      const routes=[...new Set(records.map(r=>qualificationRouteName(r.qualificationRoute,t)))];
      const notes=bookNotes(o.planning?.admission?.reference,t);
      const chosen=s.preference?.programmeId===p.programmeId&&s.preference?.offeringId===o.offeringId;
      const ml=o.prediction||(p.experimental?.recommendedOfferingId===o.offeringId?p.experimental:null);
      const prediction=ml?.ranked?({
        STRONG_FOUNDATION:t('Asas kukuh','Strong foundation'),
        DEVELOPING_FOUNDATION:t('Asas sedang berkembang','Developing foundation'),
        PREPARATION_PRIORITY:t('Keutamaan persediaan','Preparation priority')
      }[ml.label]+(ml.equalPredictionCount>1?t(' (seri)',' (tie)'):'')):null;
      text([chosen?t('Pilihan saya','Preferred'):null,p.programmeId+'/'+o.offeringId,
        o.facts.campus||t('Kampus tidak dinyatakan','Campus unspecified'),
        o.facts.campus&&o.factEvidence?.campus?.status!=='VERIFIED_REFERENCE'?t('Kampus rujukan','Campus reference'):null,o.facts.studyMode,o.academicSession,o.facts.duration,
        prediction?t('Eksperimen: ','Experimental: ')+prediction:p.aiReason?t('Pilihan program AI','AI programme choice'):t('Tanpa ranking','Unranked')].filter(Boolean).join(' · '));
      text((o.verificationStatus==='VERIFIED'?t('Disahkan','Verified'):t('Rujukan','Reference'))+' | '+
        (routes.length?t('Syarat mengikut laluan: ','Conditions by route: ')+routes.join(' / '):
          notes.length?t('Lihat nota sumber','See source notes'):t('Syarat kemasukan belum disahkan.','Requirements not yet verified.')),
        'note',officialCourseSource(o.source?.url,provider));
      if(o.planning?.admission)text(admissionLabel(o.planning.admission,t)+' · '+revisionAdvice(o.planning,t),'note');
      for(const {label,url} of notes)text(label,'note',url);
      const numbers=[];
      for(const r of records){
        const key=JSON.stringify([p.programmeId,r.qualificationRoute,r.scope,r.sourceUrl,r.academicSession,r.verificationStatus,r.conditions]);
        if(!references.has(key))references.set(key,{n:references.size+1,r,p});
        numbers.push(references.get(key).n);
      }
      if(numbers.length)text(t('Lampiran syarat: ','Conditions appendix: ')+numbers.join(', '),'note');
    }
  };
  doc.moveDown();
  text('1   '+t('Tingkatan 3','Form 3')+' · '+scopeName(s.selection.field,language)+' · '+
    (s.request.mode==='CUSTOM'?t('Pilihan sendiri','Custom'):t('Penilaian Kerjaya','Career Assessment')),'heading');
  text(s.academicEvidence.results.map(g=>(g.subjectName||g.subjectCode||'-')+': '+(g.grade||'-')).join('  /  ')||t('Tiada gred','No recorded grades'));
  text('2   '+t('Persediaan Tingkatan 4 & 5','Form 4 & 5 preparation'),'heading');
  if(s.degrees.some(p=>p.offerings.some(o=>o.planning)))text(streamAdvice(t),'note');
  if(s.schoolPackages){
    for(const p of s.schoolPackages.filter(p=>p.aiReason))text(p.name+' · '+aiGuidance(p,t));
    const {core,relevant,other,practice}=preparationGroups(s,t);
    if(core.length)text(t('Subjek teras: ','Core subjects: ')+core.join(', '));
    if(relevant.length)text(t('Pilihan subjek berkaitan: ','Relevant subject options: ')+relevant.join(', '));
    if(other.length)text(t('Pilihan subjek lain: ','Other subject options: ')+other.join(', '),'note');
    if(practice.length)text(t('Lebihkan latihan: ','Extra practice: ')+practice.map(g=>g.name+' ('+g.grade+')').join(', '));
    if(!core.length&&!relevant.length&&!other.length)text(t('Semak pilihan dengan guru.','Check options with your teacher.'));
  }else{
    const subjects=[...new Set(s.preparation.flatMap(r=>r.subjects))];
    text(subjects.length?t('Subjek disebut termasuk alternatif: ','Subjects mentioned including alternatives: ')+subjects.join(', '):
      t('Tiada maklumat subjek berstruktur. Semak syarat bersama guru.','No structured subject guidance. Check conditions with a teacher.'));
  }
  text(t('Bukan pakej wajib atau keputusan kelayakan SPM. Syarat penuh tersedia dalam Sejarah Cadangan.',
    'Not a compulsory package or SPM eligibility decision. See Recommendation History for full conditions.'),'note');
  text('3   '+t('Selepas SPM · Sehingga 3 pilihan','Post-SPM · Up to 3 options'),'heading');
  text(t('Pilihan berasingan. Tiada jaminan kemasukan atau pemindahan kredit.',
    'Separate alternatives. No guaranteed progression, admission or credit transfer.'));
  if(s.coverage)text(t('Pilihan selepas SPM: ','Post-SPM options: ')+s.coverage.postOptions+' · '+t('Halaman ','Page ')+((s.request.postPage||0)+1)+
    (s.recommendationBasis==='LOCAL_MATCH'?t('. Padanan katalog dalam EduPath.','. Local catalogue matching in EduPath.'):s.recommendationBasis==='DEEPSEEK'?t('. Panduan AI sahaja.','. AI guidance only.'):s.postRanking?.modelInvoked?t('. Ramalan eksperimen menggunakan label sintetik.','. Experimental predictions use synthetic labels.'):
    t('. Rujukan tanpa ranking.','. Unranked references.')),'note');
  if(!s.coverage&&s.postSpm.length<3)text(t('Bukti terhad untuk pilihan lain.','Insufficient evidence for three options.'),'note');
  s.postSpm.forEach(programme);
  text('4   '+t('Sarjana Muda · Sehingga 3 program','Degree · Up to 3 programmes'),'heading');
  if(s.coverage)text(t('Program ijazah: ','Degree programmes: ')+s.coverage.degrees+' · '+t('Halaman ','Page ')+((s.request.degreePage||0)+1),'note');
  text(s.recommendationBasis==='LOCAL_MATCH'?t('Padanan EduPath bukan jaminan kemasukan.','EduPath matches do not guarantee admission.'):s.recommendationBasis==='DEEPSEEK'?t('Pilihan AI bukan jaminan kemasukan.','AI choices do not guarantee admission.'):s.ranking?.modelInvoked?t('Eksperimen FYP: label sintetik, penawaran bertanda sahaja. Ramalan sama bermakna seri.',
    'FYP experiment: synthetic labels, marked offerings only. Equal predictions are tied.'):
    t('Rujukan tanpa ranking atau ramalan.','Unranked references, no predictions.'));
  if(!s.degrees.length)text(t('Tiada ijazah bersumber.','No supported degrees.'));
  s.degrees.forEach(programme);
  text('5   '+t('Kerjaya Masa Hadapan','Future Career'),'heading');
  if(!s.careers.length)text(t('Tiada contoh kerjaya bersumber.','No sourced examples available.'));
  else{
    text(t('Contoh sahaja, bukan jaminan pekerjaan.','Examples only, not guaranteed employment.'));
    const groups=new Map();
    for(const c of s.careers){
      const key=JSON.stringify([c.programmeId,c.sourceUrl]);
      if(!groups.has(key))groups.set(key,{...c,names:[]});
      groups.get(key).names.push(c.name);
    }
    for(const c of groups.values())text(c.names.join(', ')+' · '+c.programmeName,'note',c.sourceUrl);
  }
  if(s.preferredExtra){
    text(t('Pilihan sendiri di luar cadangan','Other preference outside recommendations'),'heading');
    programme(s.preferredExtra);
  }
  if(references.size){
    text(t('Lampiran syarat','Conditions appendix'),'heading');
    text(t('Laluan berbeza ialah pilihan. Semak syarat am dan khas bagi laluan anda. Rujukan sahaja. Klik tajuk untuk sumber.','Routes are alternatives. Check both general and specific conditions for your route. Reference only. Click a heading for its source.'),'note');
    for(const {n,r,p} of references.values()){
      const scope=r.scope==='GENERAL'?t('Am','General'):t('Khas','Programme-specific');
      text([n,p.officialCode||p.name,qualificationRouteName(r.qualificationRoute,t),scope,r.academicSession,
        r.verificationStatus==='VERIFIED'?t('Disahkan','Verified'):t('Rujukan','Reference')].filter(Boolean).join(' · '),'title',r.sourceUrl);
      const tree=requirementPresentationTree(r.conditions?.rules);
      if(identifiableConditions(tree))text(describe(tree,t),'note');
      const original=r.conditions?.officialText?.trim();
      if(original)text(original.replace(/\s+/g,' '),'note');
    }
  }
}
