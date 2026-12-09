// Explicit form fields: never copy hidden requirements or programme relations.
export const universityFields=['universityCode','name','state','location','type','website','established','about','status'];
export function universityFormValues(item={}){
 return Object.fromEntries(universityFields.map(key=>[key,item[key]??(key==='status'?'ACTIVE':key==='type'?'Public University':'')]));
}
export function careerKey(value){return value.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();}
export function universityPayload(form,careers){
 return {...Object.fromEntries(universityFields.map(key=>[key,String(form[key]??'').trim()])),careerOpportunities:[...careers]};
}
