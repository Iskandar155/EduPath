import {V2_VERSION} from '../shared/assessmentV2.js';
import {GRADE_POINTS} from '../shared/academics.js';
import {FIELD_SUBJECTS,fieldName} from '../shared/roadmap.js';
import {subjectKey} from '../shared/entryRequirements.js';
import {spmPreparation} from './spmPreparation.js';
import {scopeParent,STUDENT_FIELDS} from '../shared/studentScope.js';
import {FIELD_LEARNING,careerDescription} from './pathwayLearning.js';
const unique=xs=>[...new Set(xs.filter(Boolean))];
const name=r=>r.subject?.name||r.name||'';
const gradeLabel=r=>`${name(r)} (${r.grade})`;
const subjectPurpose=(r,learning,t,field)=>['BM','BI'].includes(r.subject?.code)?t('memahami bahan bacaan dan menerangkan idea dengan jelas','understanding written material and explaining ideas clearly'):learning?t(...learning.purpose):field;
// Explanation only. No cross-qualification grade comparison or eligibility calculation.
export function pathwayGuidance(data,plan,selectedId,t,language='en') {
 const academics=Array.isArray(data.academics)?data.academics:[],model=spmPreparation(plan,selectedId,academics),learning=FIELD_LEARNING[plan.field]||FIELD_LEARNING[scopeParent(plan.field)];
 const codes=FIELD_SUBJECTS[plan.field]||[];
 const named=new Set([...(plan.packages||[]).flatMap(p=>p.subjects||[]),...model.entries.map(e=>e.subject)].map(subjectKey));
 const valid=academics.filter(r=>Object.hasOwn(GRADE_POINTS,r.grade)&&(codes.includes(r.subject?.code)||named.has(subjectKey(name(r)))));
 const sorted=[...valid].sort((a,b)=>Number(codes.includes(b.subject?.code))-Number(codes.includes(a.subject?.code))||GRADE_POINTS[b.grade]-GRADE_POINTS[a.grade]);
 const best=sorted.slice(0,2),foundation=sorted.filter(r=>['D','E','F'].includes(r.grade));
 const strengths=best.map(r=>['D','E','F'].includes(r.grade)?t(`Keputusan ${gradeLabel(r)} memberi titik mula untuk membina semula asas; ia tidak menutup pilihan bidang ini.`,`Your recorded ${gradeLabel(r)} gives a starting point for rebuilding foundations; it does not close this pathway.`):t(`${gradeLabel(r)} boleh membantu anda membina asas untuk ${subjectPurpose(r,learning,t,fieldName(plan.field,language))}.`,`${gradeLabel(r)} can help you build a foundation for ${subjectPurpose(r,learning,t,fieldName(plan.field,language))}.`));
 if(!plan.field)strengths.push(t('Pilih subbidang yang disokong apabila tersedia. Jika arah akademik anda di luar skop semasa, gunakan Minat Saya; rekod asal tidak berubah.','Choose a supported subfield when available. If your academic direction is outside the current scope, use My Interest; original records remain unchanged.'));
 else if(!strengths.length)strengths.push(t('Gred berkaitan belum lengkap. Tambah keputusan sebenar subjek yang anda ambil; subjek yang tiada bukan gred gagal.','Related grades are incomplete. Add actual results for subjects you study; a missing subject is not a failed grade.'));
 const assessment=data.careerAssessment,signals=assessment?.status==='COMPLETED'?(assessment.ranking||[]).filter(r=>Number.isFinite(r.score)&&r.score>0):[];
 const isV2=assessment?.version===V2_VERSION;
 const signal=signals.find(r=>r.category===(isV2?plan.field:scopeParent(plan.field))),top=signals.filter(r=>r.rank===1);
 let assessmentText;
 if(assessment?.status==='NOT_COMPLETED')assessmentText=t('Lengkapkan Penilaian Kerjaya anda untuk panduan yang lebih peribadi.','Complete your Career Assessment for more personalised guidance.');
 else if(!signals.length)assessmentText=t('Keputusan penilaian lengkap belum tersedia untuk pelan ini; padanan minat belum dapat dijelaskan.','Completed assessment results are unavailable for this plan; interest alignment cannot yet be explained.');
 else if(signal)assessmentText=signal.rank===1?t(`${fieldName(plan.field,language)} ialah antara minat tertinggi yang anda nyatakan${top.length>1?' (seri dengan bidang lain)':''}.`,`${fieldName(plan.field,language)} is among your strongest expressed interests${top.length>1?' (tied with other fields)':''}.`):t(`Anda menyatakan minat dalam ${fieldName(plan.field,language)}, tetapi minat dalam ${top.map(r=>fieldName(r.category,language)).join(', ')} lebih kuat.`,`You expressed interest in ${fieldName(plan.field,language)}, but stronger interest in ${top.map(r=>fieldName(r.category,language)).join(', ')}.`);
 else assessmentText=t(`Jawapan anda lebih menonjolkan ${top.map(r=>fieldName(r.category,language)).join(', ')}; tiada pilihan bagi bidang ini direkodkan. Anda masih boleh menerokainya.`,`Your answers highlight ${top.map(r=>fieldName(r.category,language)).join(', ')}; no selections for this field were recorded. You can still explore it.`);
 const activities=signals.length?unique((assessment.activities||[]).filter(a=>a.category===scopeParent(plan.field)).map(a=>a.text?.[language])).slice(0,1):[];
 const selfSkills=signal?unique((assessment.skills||[]).filter(s=>s.category===scopeParent(plan.field)).map(s=>s.text?.[language]||s[language])).slice(0,2):[];
 if(!isV2&&STUDENT_FIELDS[plan.field]&&signals.length)assessmentText=t('Penilaian ini merekod minat dalam bidang umum, bukan subbidang khusus. ','This assessment records broad interests, not a specific subfield. ')+assessmentText.replaceAll(fieldName(plan.field,language),fieldName(scopeParent(plan.field),language));
 if(isV2&&signal){
  const relative=signal.rank===1?t(`Skor ini tertinggi dalam jawapan anda${top.length>1?' dan seri dengan bidang lain':''}.`,`This is the highest score in your responses${top.length>1?' and is tied with other fields':''}.`):t('Bidang lain menerima skor yang lebih tinggi dalam jawapan anda.','Other fields received higher scores in your responses.');
  assessmentText=t('Skor minat yang direkodkan untuk ','Your recorded interest score for ')+fieldName(plan.field,language)+': '+Number(signal.percentage).toLocaleString(language==='bm'?'ms-MY':'en-MY',{maximumFractionDigits:1})+'% ('+signal.score+'/15). '+relative+' '+t('Kedudukan relatif ini tidak semestinya menunjukkan minat kuat. Ini minat kendiri, bukan kebolehan atau kebarangkalian kemasukan.','This relative rank does not necessarily indicate strong interest. This is expressed interest, not aptitude or admission probability.');
 }
 if(!plan.field)assessmentText=t('Tiada subbidang dipilih untuk laluan akademik ini. Keputusan penilaian asal dikekalkan.','No subfield is selected for this academic pathway. Original assessment results are preserved.');
 const interests=[assessmentText];
 if(activities.length)interests.push(t(`Aktiviti yang anda pilih: ${activities[0]}`,`An activity you selected: ${activities[0]}`));
 else if(selfSkills.length)interests.push(t(`Kekuatan kendiri yang anda pilih: ${selfSkills.join(', ')}.`,`Self-reported strengths you selected: ${selfSkills.join(', ')}.`));
 const facts=model.option?.course?.facts||{};
 const recordedText=[facts.structure,facts.description].find(x=>typeof x==='string'&&x.trim())?.trim()||null;
 const study=[learning?t(`Gambaran umum bidang: ${t(...learning.topics)}. Bukan senarai modul wajib setiap program.`,`Common field areas: ${t(...learning.topics)}. Not a required module list for every programme.`):t('Maklumat pembelajaran bidang belum tersedia.','Field learning information is not available yet.')];
 const challenges=learning?[t(...learning.challenge)]:[t('Bincangkan bentuk tugasan bidang ini dengan kaunselor sebelum memilih.','Discuss the type of coursework in this field with a counsellor before choosing.')];
 if(foundation.length)challenges.push(t(`Dengan ${gradeLabel(foundation[0])}, ulang kaji asas subjek ini dahulu supaya tugasan yang menggabungkan beberapa langkah lebih mudah diikuti.`,`With ${gradeLabel(foundation[0])}, revisit this subject’s basics first so multi-step tasks become easier to follow.`));
 // No subject is labelled weak simply for being below another recorded grade.
 const skills=learning?[t(...learning.skills)]:[];
 const careers=(plan.careers||[]).filter(c=>typeof c.name==='string'&&c.name.trim()).filter((c,i,all)=>all.findIndex(x=>x.name.trim().toLowerCase()===c.name.trim().toLowerCase())===i).slice(0,3).map(c=>({name:c.name,description:careerDescription(c.name,t)}));
 const preparation=[],focus=(foundation.length?foundation:best).slice(0,2);
 if(focus.length)preparation.push(t(`Latih ${focus.map(name).join(' dan ')} secara berkala; bawa satu contoh soalan kepada guru untuk semak cara anda menyelesaikannya.`,`Practise ${focus.map(name).join(' and ')} regularly; take an example question to your teacher to review how you solve it.`));
 else preparation.push(t('Kemas kini gred yang belum direkodkan dan bincang subjek yang tersedia di sekolah.','Update unrecorded grades and discuss subjects available at your school.'));
 if(model.requirements.length){
  const subjects=unique(model.entries.filter(e=>e.context.every(c=>c.type==='ALL'&&!c.label)).map(e=>e.subject)).slice(0,2);
  preparation.push(subjects.length?t(`Semak sasaran ${subjects.join(' dan ')} untuk ${model.option.name} dalam jadual SPM. Baca semua kumpulan DAN/ATAU dan syarat tambahan sebelum memilih pakej sekolah.`,`Review ${subjects.join(' and ')} targets for ${model.option.name} in the SPM table. Read every AND/OR group and additional condition before choosing a school package.`):t(`Buka syarat penuh ${model.option.name}; sahkan pilihan DAN/ATAU bersama guru sebelum memilih pakej sekolah.`,`Open the full requirements for ${model.option.name}; confirm AND/OR alternatives with your teacher before choosing a school package.`));
 }else preparation.push(t('Syarat SPM bagi pilihan ini belum tersedia. Dapatkan maklumat program sebelum menetapkan sasaran gred.','SPM requirements for this selection are unavailable. Obtain programme information before setting grade targets.'));
 if(learning)preparation.push(t(...learning.activity));
 return {strengths,interests,study,challenges,skills,careers,preparation,assessmentText,programme:model.option?.name??null,recordedText,best,foundation,signal:signal?.score??(signals.length?0:null)};
}
export function pathwayInsight(data,guidance,t,language='en') {
 const fields=[data.recommended?.field,data.interest?.field],names=fields.map(f=>fieldName(f,language)),parents=data.careerAssessment?.version===V2_VERSION?fields:fields.map(scopeParent);
 const academic=guidance.map((g,i)=>g.best.length?`${names[i]}: ${g.best.map(gradeLabel).join(', ')}`:null).filter(Boolean);
 const parts=[academic.length?t(`Asas akademik untuk diterokai — ${academic.join('; ')}.`,`Academic foundations to explore — ${academic.join('; ')}.`):t('Lengkapkan keputusan akademik untuk mengenali asas anda bagi kedua-dua bidang.','Complete your academic results to understand your foundations for both fields.')];
 if(fields.some(f=>!f))parts.push(t('Perbandingan minat antara dua laluan belum tersedia sehingga kedua-dua bidang dipilih.','An interest comparison is unavailable until both pathways have a selected field.'));
 else if(guidance.some(g=>g.signal===null))parts.push(guidance[0].assessmentText);
 else if(fields[0]===fields[1])parts.push(t('Kedua-dua laluan meneroka bidang yang sama. ','Both pathways explore the same field. ')+guidance[0].assessmentText);
 else if(parents[0]===parents[1])parts.push(t('Kedua-dua pilihan berkongsi bidang minat umum. Penilaian ini tidak membezakan minat antara dua subbidang tersebut.','Both choices share a broad interest area. This assessment does not distinguish interest between those subfields.'));
 else if(guidance[0].signal===guidance[1].signal)parts.push(guidance[0].signal>0?t('Minat yang dinyatakan untuk kedua-dua bidang adalah seimbang.','Your expressed interest in these two fields is equal.'):t('Tiada pilihan penilaian direkodkan bagi kedua-dua bidang; cuba aktiviti ringkas sebelum memilih.','No assessment selections were recorded for either field; try a small activity before choosing.'));
 else parts.push(t(`Penilaian anda menunjukkan minat lebih kuat dalam ${fieldName(parents[guidance[0].signal>guidance[1].signal?0:1],language)}, bukan bermakna bidang lain tidak sesuai.`,`Your assessment shows stronger interest in ${fieldName(parents[guidance[0].signal>guidance[1].signal?0:1],language)}, without ruling out the other field.`));
 if(fields[0]!==fields[1]&&fields.every(f=>FIELD_LEARNING[f]))parts.push(t(`Bandingkan pengalaman ${t(...FIELD_LEARNING[fields[0]].purpose)} dengan ${t(...FIELD_LEARNING[fields[1]].purpose)}.`,`Compare the experience of ${t(...FIELD_LEARNING[fields[0]].purpose)} with ${t(...FIELD_LEARNING[fields[1]].purpose)}.`));
 parts.push(t('Cuba satu aktiviti persediaan bagi setiap bidang, kemudian semak pakej sekolah dan syarat program bersama kaunselor.','Try one preparation activity for each field, then review school packages and programme requirements with a counsellor.'));
 return parts.join(' ');
}
