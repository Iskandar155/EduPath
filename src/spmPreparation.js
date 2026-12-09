// Presentation only: never rank, evaluate eligibility, infer grades or mutate rules.
import {subjectKey} from '../shared/entryRequirements.js';
import {programmeRequirements} from './studentProgramme.js';
export function preparationOptions(plan={}) {
 return (plan?.postSpm||[]).slice(0,3).map(option=>({stage:'post',option,
  groups:programmeRequirements(option.course).filter(group=>group.route==='SPM')}));
}
export function selectedSpmId(plan,id){const options=preparationOptions(plan);return options.some(o=>String(o.option.id)===String(id))?options.find(o=>String(o.option.id)===String(id)).option.id:options[0]?.option.id??null;}
const hasText=value=>typeof value==='string'&&!!value.trim();
const isSubject=rule=>rule?.type==='GRADE'&&rule.qualification==='SPM'&&hasText(rule.subject);
const isGroup=rule=>['ALL','ANY','AT_LEAST'].includes(rule?.type)&&Array.isArray(rule.children);
function legacyRules(conditions){
 return (conditions.subjectGroups||[]).map(group=>{
  const children=(group.subjects||[]).map(s=>({type:'GRADE',qualification:'SPM',subject:s.name,minimum:s.minimumGrade})),count=group.minimumCount??group.count;
  if(group.operator==='ALL'&&count==null)return {type:'ALL',children};
  if(group.operator==='ANY')return count>1?{type:'AT_LEAST',count,children}:{type:'ANY',children};
  // Ambiguous legacy ALL+count/unknown operators remain in the original full record.
  if(group.operator==='AT_LEAST'&&Number.isInteger(count)&&count>0)return {type:'AT_LEAST',count,children};
  return {type:'LEGACY_COMPLEX',label:group.label};
 });
}
function roots(requirement){const c=requirement.conditions||{};return c.rules?[c.rules]:legacyRules(c);}
function standalone(rule){return rule?.type==='ALL'&&!rule.label?(rule.children||[]).flatMap(standalone):[rule];}
function identity(rule){return isSubject(rule)?JSON.stringify(['GRADE',subjectKey(rule.subject),rule.minimum??null,rule.label??null]):JSON.stringify(rule);}
export function spmPreparation(plan,selected=null,academics=[]) {
 const options=preparationOptions(plan),requested=typeof selected==='object'?selected?.kind==='post'?selected.id:null:selected;
 // An explicit obsolete selection does not borrow another course's requirements.
 const chosen=requested==null?options[0]:options.find(o=>String(o.option.id)===String(requested));
 const requirements=chosen?.groups.flatMap(g=>g.requirements)||[],cards=[],seen=new Set(),entries=[];
 const currentGrade=subject=>{const matches=academics.filter(a=>subjectKey(a.subject?.name||a.subject||a.name)===subjectKey(subject));return matches.length===1?matches[0].grade:null;};
 function walk(rule,context=[],requirement){
  if(isSubject(rule))entries.push({key:subjectKey(rule.subject),subject:rule.subject,grade:hasText(rule.minimum)?rule.minimum:null,context,scope:requirement.scope,requirementId:requirement.id});
  for(const child of rule?.children||[])walk(child,[...context,{type:rule.type,count:rule.count,label:rule.label}],requirement);
 }
 for(const r of requirements)for(const root of roots(r)){
  walk(root,[],r);
  for(const rule of standalone(root)){
   if(!rule)continue;const key=identity(rule);if(seen.has(key))continue;seen.add(key);
   const simple=isGroup(rule)&&rule.children.length>0&&rule.children.every(isSubject)&&(rule.type!=='AT_LEAST'||Number.isInteger(rule.count)&&rule.count>0);
   const card={key,rule,scope:r.scope,requirementId:r.id};
   if(isSubject(rule))Object.assign(card,{kind:'subject',subject:rule.subject,subjectKey:subjectKey(rule.subject),grade:hasText(rule.minimum)?rule.minimum:null,currentGrade:currentGrade(rule.subject)});
   else if(simple)Object.assign(card,{kind:'group',subjects:rule.children.map(child=>({subject:child.subject,key:subjectKey(child.subject),grade:hasText(child.minimum)?child.minimum:null,currentGrade:currentGrade(child.subject)}))});
   else if(['CREDITS','SUBJECT_COUNT'].includes(rule.type)&&rule.qualification==='SPM')card.kind='count';else card.kind='complex';
   cards.push(card);
  }
 }
 const academic=cards.filter(c=>c.kind!=='complex'),additional=cards.filter(c=>c.kind==='complex'),counts=new Map();
 for(const e of entries){const old=counts.get(e.key)||new Set();old.add(e.grade);counts.set(e.key,old);}
 return {options,option:chosen?.option??null,requirements,cards:academic.slice(0,5),allCards:academic,additional,entries,totalSubjects:new Set(entries.map(e=>e.key)).size,selected:!!chosen,conflictingSubjects:[...counts].filter(([,grades])=>grades.size>1).map(([key])=>key)};
}
export function compareSpmTargets(left,right){
 const keys=[...new Set([...left.entries,...right.entries].map(e=>e.key))];
 const entries=(model,key)=>{const seen=new Set();return model.entries.filter(e=>e.key===key).filter(e=>{const k=JSON.stringify([e.grade,e.context]);if(seen.has(k))return false;seen.add(k);return true;});};
 return keys.map(key=>{const a=entries(left,key),b=entries(right,key);return {key,subject:(a[0]||b[0]).subject,left:a,right:b,group:a.length&&b.length?'shared':a.length?'recommended':'interest'};});
}
