import {useState} from 'react';
import {GRADE_SCALES} from '../shared/entryRequirements';
export const newRequirementRule=type=>type==='ALL'||type==='ANY'?{type,label:null,children:[]}:
 type==='AT_LEAST'?{type,label:null,count:1,children:[]}:
 type==='GRADE'?{type,qualification:'SPM',subject:'',minimum:'C'}:
 type==='CREDITS'?{type,qualification:'SPM',count:3,minimum:'C'}:
 type==='SUBJECT_COUNT'?{type,qualification:'SPM',count:1,minimum:'C',exclude:[]}:
 type==='CGPA'?{type,qualification:'DIPLOMA',minimum:2.5}:
 type==='MUET'?{type,scale:'CEFR',minimum:3}:
 type==='QUALIFICATION'?{type,value:''}:{type:'MANUAL',text:''};
const names={GRADE:['Subjek dan gred','Subject and grade'],CREDITS:['Kepujian minimum SPM','Minimum SPM credits'],CGPA:['PNGK minimum','Minimum CGPA'],MUET:['Syarat MUET','MUET requirement'],MANUAL:['Syarat bertulis','Written condition'],ALL:['Semua (AND)','All (AND)'],ANY:['Salah satu (OR)','Any (OR)'],AT_LEAST:['Sekurang-kurangnya N','At least N'],SUBJECT_COUNT:['Bilangan subjek','Subject count'],QUALIFICATION:['Kelayakan khusus','Specific qualification']};
export default function RequirementRuleEditor({rule,onChange,onRemove,t,depth=0}){
 const [addType,setAddType]=useState('GRADE');
 if(!rule)return <button type="button" className="button outline" onClick={()=>onChange(newRequirementRule('ALL'))}>{t('+ Tambah kumpulan syarat','+ Add condition group')}</button>;
 const field=(key,value)=>onChange({...rule,[key]:value});
 const input=(label,key,props={})=><label>{label}<input aria-label={label} {...props} value={rule[key]??''} onChange={e=>field(key,props.type==='number'?(e.target.value===''?'':Number(e.target.value)):key==='label'&&!e.target.value.trim()?null:e.target.value)}/></label>;
 const qualification=<label>{t('Kelayakan subjek / PNGK','Subject / CGPA qualification')}<select aria-label={t('Kelayakan subjek / PNGK','Subject / CGPA qualification')} value={rule.qualification} onChange={e=>onChange({...rule,qualification:e.target.value,...(['GRADE','SUBJECT_COUNT'].includes(rule.type)&&!GRADE_SCALES[e.target.value].includes(rule.minimum)?{minimum:'C'}:{})})}>{Object.keys(GRADE_SCALES).map(q=><option key={q}>{q}</option>)}</select></label>;
 return <fieldset className="requirement-rule-editor" data-editor-rule={rule.type}><legend>{names[rule.type]?t(...names[rule.type]):rule.type}</legend>
  {rule.children?<>
   <div className="requirement-form-grid"><label>{t('Logik kumpulan','Group logic')}<select aria-label={t('Logik kumpulan','Group logic')} value={rule.type} onChange={e=>{const {count,...rest}=rule;onChange({...rest,type:e.target.value,...(e.target.value==='AT_LEAST'?{count:count||1}:{})});}}><option value="ALL">{t('Semua syarat (AND)','All conditions (AND)')}</option><option value="ANY">{t('Salah satu pilihan (OR)','Any option (OR)')}</option><option value="AT_LEAST">{t('Sekurang-kurangnya N pilihan','At least N options')}</option></select></label>{input(t('Label kumpulan (pilihan)','Group label (optional)'),'label',{maxLength:300})}{rule.type==='AT_LEAST'&&input(t('Bilangan minimum','Minimum count'),'count',{type:'number',min:1,max:50,required:true})}</div>
   {rule.children.map((child,i)=><RequirementRuleEditor key={i} rule={child} t={t} depth={depth+1} onChange={value=>field('children',rule.children.map((r,j)=>i===j?value:r))} onRemove={()=>field('children',rule.children.filter((_,j)=>i!==j))}/>)}
   <div className="requirement-add-rule"><label>{t('Jenis syarat baharu','New condition type')}<select aria-label={t('Jenis syarat baharu','New condition type')} value={addType} onChange={e=>setAddType(e.target.value)}>{Object.entries(names).filter(([key])=>depth<7||!['ALL','ANY','AT_LEAST'].includes(key)).map(([key,n])=><option key={key} value={key}>{t(...n)}</option>)}</select></label><button type="button" className="button outline" disabled={rule.children.length>=50} onClick={()=>field('children',[...rule.children,newRequirementRule(addType)])}>{t('+ Tambah syarat','+ Add condition')}</button></div>
   {!rule.children.length&&<p className="requirements-summary-note">{t('Tambah sekurang-kurangnya satu syarat, atau buang kumpulan kosong ini.','Add at least one condition, or remove this empty group.')}</p>}
  </>:<div className="requirement-form-grid">
   {['GRADE','CGPA','SUBJECT_COUNT'].includes(rule.type)&&qualification}
   {rule.type==='GRADE'&&input(t('Nama subjek','Subject name'),'subject',{required:true,maxLength:100})}
   {['GRADE','SUBJECT_COUNT'].includes(rule.type)&&<label>{t('Gred minimum','Minimum grade')}<select aria-label={t('Gred minimum','Minimum grade')} value={rule.minimum} onChange={e=>field('minimum',e.target.value)}>{GRADE_SCALES[rule.qualification]?.map(g=><option key={g}>{g}</option>)}</select></label>}
   {['CREDITS','SUBJECT_COUNT'].includes(rule.type)&&input(t('Bilangan minimum','Minimum count'),'count',{type:'number',min:1,max:20,required:true})}
   {rule.type==='CREDITS'&&<p>{t('SPM: setiap kepujian sekurang-kurangnya gred C.','SPM: each credit is at least grade C.')}</p>}
   {rule.type==='SUBJECT_COUNT'&&<label>{t('Subjek dikecualikan (satu setiap baris)','Excluded subjects (one per line)')}<textarea value={(rule.exclude||[]).join('\n')} onChange={e=>field('exclude',e.target.value.split('\n'))} onBlur={()=>field('exclude',(rule.exclude||[]).map(v=>v.trim()).filter(Boolean))}/></label>}
   {rule.type==='CGPA'&&input(t('PNGK minimum','Minimum CGPA'),'minimum',{type:'number',min:0,max:4,step:0.01,required:true})}
   {rule.type==='MUET'&&<><label>{t('Skala MUET','MUET scale')}<select aria-label={t('Skala MUET','MUET scale')} value={rule.scale} onChange={e=>field('scale',e.target.value)}><option value="CEFR">CEFR</option><option value="LEGACY">{t('Skala lama','Legacy scale')}</option></select></label>{input(t('Band minimum','Minimum band'),'minimum',{type:'number',min:1,max:rule.scale==='LEGACY'?6:5,step:rule.scale==='LEGACY'?1:0.5,required:true})}</>}
   {rule.type==='QUALIFICATION'&&input(t('Kelayakan diperlukan','Required qualification'),'value',{required:true,maxLength:80})}
   {rule.type==='MANUAL'&&<label>{t('Syarat penuh','Complete condition')}<textarea required maxLength={3000} value={rule.text} onChange={e=>field('text',e.target.value)}/></label>}
  </div>}
  <button type="button" className="requirement-remove" onClick={onRemove||(()=>onChange(null))}>{t('Buang daripada borang','Remove from form')}</button>
 </fieldset>;
}
