import {useId,useState} from 'react';
import {BookOpen,ChevronDown} from 'lucide-react';
import {spmPreparation,preparationOptions,compareSpmTargets} from './spmPreparation.js';
import {RequirementRecord} from './ProgrammeRequirementsViewer';
import {RequirementRule} from './EntryRequirements';
import './spm-preparation.css';
const gradeText=(grade,t)=>grade??t('Tidak dinyatakan','Not stated');
const groupTitle=(rule,t)=>rule.type==='ALL'?t('Semua subjek berikut (DAN)','All of the following (AND)'):rule.type==='ANY'?t('Pilih SATU subjek berikut (ATAU)','Choose ONE of the following (OR)'):t(`Pilih sekurang-kurangnya ${rule.count} subjek berikut`,`Choose at least ${rule.count} of the following subjects`);
export function SpmCourseSelector({plan,selectedId,onSelect,t}){
 const options=preparationOptions(plan),id=useId(),label=t('Pilih program untuk melihat sasaran SPM','Choose a programme to view its SPM targets');
 return <div className="spm-course-selector"><label htmlFor={id}>{label}</label><select id={id} aria-label={label} value={selectedId??''} disabled={!options.length} onChange={e=>onSelect(options.find(o=>String(o.option.id)===e.target.value)?.option.id??null)}>
  {!options.length&&<option value="">{t('Tiada pilihan Post-SPM tersedia','No Post-SPM options available')}</option>}{options.map(({option},index)=><option key={option.id} value={option.id}>{index+1}. {option.name||option.course?.programme?.name} · {option.provider||''}</option>)}
 </select></div>;
}
function GradeValues({subject,t}){return <><span className="spm-future-grade">{t('Sasaran SPM masa hadapan','Future SPM target')}: <strong>{gradeText(subject.grade,t)}</strong></span>{subject.currentGrade!=null&&<small className="spm-current-grade">{t('Gred Tingkatan 3 semasa','Current Form 3 grade')}: {subject.currentGrade}</small>}</>;}
export function SpmTargetCard({card,t}){
 const [expanded,setExpanded]=useState(false);
 return <article className={'spm-target-card spm-'+card.kind} data-target-kind={card.kind} data-subject-key={card.subjectKey}>
  {card.rule.label&&<small>{card.rule.label}</small>}
  {card.kind==='subject'?<><h4>{card.subject}</h4><GradeValues subject={card} t={t}/></>:card.kind==='group'?<><h4>{groupTitle(card.rule,t)}</h4><ul>{(expanded?card.subjects:card.subjects.slice(0,5)).map((s,i)=><li key={i}><span>{s.subject}</span><GradeValues subject={s} t={t}/></li>)}</ul>{card.subjects.length>5&&<button type="button" className="spm-show-all" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?t('Tunjukkan Ringkasan','Show Summary'):t('Tunjukkan Semua Subjek','Show All Subjects')} ({card.subjects.length})</button>}</>:<><h4>{card.rule.type==='CREDITS'?t('Bilangan kepujian minimum','Minimum credit count'):t('Bilangan subjek minimum','Minimum subject count')}: {card.rule.count??t('Tidak dinyatakan','Not stated')}</h4><p>{t('Syarat minimum direkodkan','Recorded minimum condition')}: <strong>{gradeText(card.rule.minimum,t)}</strong></p>{!!card.rule.exclude?.length&&<p>{t('Tidak termasuk','Excluding')}: {card.rule.exclude.join(', ')}</p>}</>}
 </article>;
}
export default function SpmPreparation({plan,selectedId,onSelect,academics=[],snapshot=false,t=(bm,en)=>en}){
 const model=spmPreparation(plan,selectedId,academics),[open,setOpen]=useState(false),[all,setAll]=useState(false),id=useId();
 return <div className="spm-preparation" data-spm-selected={model.option?.id??''}>
  <SpmCourseSelector plan={plan} selectedId={model.option?.id} onSelect={onSelect} t={t}/>
  <p className="spm-scope">{t('Sorotan SPM berstruktur bagi penawaran ini sahaja. Baca syarat penuh untuk semua syarat, termasuk yang direkodkan sebagai teks.','Structured SPM highlights for this offering only. Read full requirements for all conditions, including those recorded as text.')}{snapshot&&' '+t('Rujukan snapshot tersimpan; bukan semakan katalog terkini.','Saved snapshot reference; not a current catalogue check.')}</p>
  <div className="spm-target-grid">{(all?model.allCards:model.cards).map(card=><SpmTargetCard card={card} key={card.key} t={t}/>)}</div>
  {model.allCards.length>5&&<button type="button" className="spm-show-all" aria-expanded={all} onClick={()=>setAll(v=>!v)}>{all?t('Tunjukkan Ringkasan','Show Summary'):t('Tunjukkan Semua Subjek','Show All Subjects')} ({model.allCards.length} {t('kad / kumpulan','cards / groups')})</button>}
  {!model.cards.length&&<p>{t('Tiada sasaran subjek SPM berstruktur tersedia untuk program ini. Lihat syarat penuh; gred tidak direka.','No structured SPM subject targets are available for this programme. View full requirements; grades are not invented.')}</p>}
  {!!model.additional.length&&<details className="spm-additional"><summary>{t('Syarat tambahan / gabungan kompleks','Additional conditions / complex combinations')} ({model.additional.length})</summary>{model.additional.map(card=><div key={card.key}>{card.rule.type==='LEGACY_COMPLEX'?<p>{t('Gabungan asal tersedia dalam syarat penuh.','The original combination is available in full requirements.')}</p>:<RequirementRule rule={card.rule} compact t={t}/>}</div>)}</details>}
  {!!model.conflictingSubjects.length&&<p className="spm-disclaimer">{t('Sesetengah subjek mempunyai syarat atau pilihan gred berbeza. Rujuk kumpulan dan syarat penuh; tiada satu gred gabungan direka.','Some subjects have different conditions or grade alternatives. Refer to their groups and full requirements; no combined grade is invented.')}</p>}
  <p className="spm-disclaimer">{t('Matlamat persediaan sahaja. Gred Tingkatan 3 bukan keputusan SPM atau bukti kelayakan masuk.','Preparation goals only. Form 3 grades are not SPM results or proof of admission eligibility.')}</p>
  <button className="button outline spm-details-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><BookOpen size={16}/>{open?t('Tutup Syarat Penuh','Hide Full Requirements'):t('Lihat Syarat Penuh','View Full Requirements')}<ChevronDown size={16}/></button>
  {open&&<div id={id} className="spm-programme-details" data-spm-offering={model.option?.id} data-spm-route="SPM">
   <p>{t('Semua syarat am, khas, pilihan dan nota yang direkodkan untuk laluan SPM penawaran ini. Syarat bagi laluan kelayakan lain tidak digabungkan.','All recorded general, specific, alternative conditions and notes for this offering’s SPM route. Other qualification routes are not combined.')}</p>
   {model.requirements.map((r,i)=><RequirementRecord key={r.id??i} requirement={r} provider={model.option?.provider||model.option?.course?.programme?.provider?.code||model.option?.course?.programme?.university?.universityCode} t={t}/>)}
   {!model.requirements.length&&<p>{t('Syarat SPM belum tersedia bagi penawaran ini.','SPM requirements are not available for this offering yet.')}</p>}
  </div>}
 </div>;
}
function ComparisonValue({entries,t}){
 if(!entries.length)return <span>{t('Tidak disenaraikan','Not listed')}</span>;
 return <ul>{entries.map((e,i)=><li key={i}><strong>{gradeText(e.grade,t)}</strong>{e.context.some(c=>c.type!=='ALL')?<small className="spm-choice-note">{t('Pilihan, bukan wajib sendiri','An option, not required alone')}{e.context.filter(c=>c.type!=='ALL').map((c,j)=><span key={j}> · {c.type==='ANY'?t('ATAU (pilih satu)','OR (choose one)'):c.type==='AT_LEAST'?t(`pilih sekurang-kurangnya ${c.count}`,`choose at least ${c.count}`):c.type}</span>)}</small>:<small>{e.context.some(c=>c.label)?t('Tertakluk pada syarat berlabel','Subject to labelled conditions'):t('Wajib (DAN)','Required (AND)')}</small>}{e.context.filter(c=>c.label).map((c,j)=><small key={j}>{c.label}</small>)}</li>)}</ul>;
}
export function SpmComparison({data,selections,onSelect,t}){
 const academicLabel=t('Cadangan Akademik','Academic Recommendation'),interestLabel=t('Minat Pilihan Saya','My Chosen Interest');
 const left=spmPreparation(data.recommended,selections.RECOMMENDED,data.academics),right=spmPreparation(data.interest,selections.INTEREST,data.academics),rows=compareSpmTargets(left,right),[all,setAll]=useState(false);
 return <section className="spm-comparison compare-section" id="comparison-spm"><h2>{t('Perbandingan Syarat SPM','SPM Requirements Comparison')}</h2>
  <div className="spm-comparison-selectors">{[[data.recommended,left,'RECOMMENDED',academicLabel],[data.interest,right,'INTEREST',interestLabel]].map(([plan,model,mode,label])=><div key={mode} role="group" aria-label={label}><h4>{label}</h4><SpmCourseSelector plan={plan} selectedId={model.option?.id} onSelect={id=>onSelect(mode,id)} t={t}/></div>)}</div>
  <p className="spm-disclaimer">{t('Sasaran SPM masa hadapan, bukan penilaian kelayakan menggunakan gred Tingkatan 3. “Tidak disenaraikan” bukan pengecualian rasmi. Baca syarat penuh untuk semua pilihan dan nota.','Future SPM targets, not eligibility assessed from Form 3 grades. “Not listed” is not an official exemption. Read full conditions for all alternatives and notes.')}</p>
  {!!rows.length&&<div className="spm-comparison-table"><table aria-label={t('Perbandingan Subjek dan Gred SPM','SPM Subject and Grade Comparison')}><thead><tr><th scope="col">{t('Subjek','Subject')}</th><th scope="col">{academicLabel}</th><th scope="col">{interestLabel}</th></tr></thead><tbody>{(all?rows:rows.slice(0,5)).map(row=><tr key={row.key}><th scope="row">{row.subject}</th><td><ComparisonValue entries={row.left} t={t}/></td><td><ComparisonValue entries={row.right} t={t}/></td></tr>)}</tbody></table></div>}
  {!rows.length&&<p>{t('Tiada subjek berstruktur untuk dibandingkan. Semak syarat penuh di bawah.','No structured subjects to compare. Check full conditions below.')}</p>}
  {rows.length>5&&<button type="button" className="spm-show-all" aria-expanded={all} onClick={()=>setAll(v=>!v)}>{all?t('Tunjukkan Ringkasan','Show Summary'):t('Tunjukkan Semua Subjek','Show All Subjects')}</button>}
  <div className="spm-comparison-combinations">{[[left,academicLabel],[right,interestLabel]].map(([model,label])=><details className="compare-full-requirements" key={label+'-'+model.option?.id}><summary>{label} · {t('Syarat penuh dan pilihan alternatif','Full conditions and alternatives')}</summary><div><h3>{model.option?.name||t('Tiada program','No programme')}</h3>{model.requirements.map((r,i)=><RequirementRecord key={r.id??i} requirement={r} provider={model.option?.provider||model.option?.course?.programme?.university?.universityCode} t={t}/>)}{!model.requirements.length&&<p>{t('Syarat SPM belum tersedia untuk program ini.','SPM requirements are not available for this programme yet.')}</p>}</div></details>)}</div>
 </section>;
}
