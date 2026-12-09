import {parseCsvRows} from './requirementImport.js';
// CSV exported from Excel is supported; facts and provenance are JSON cells.
// Unreviewed PDF text must be transcribed and verified before creating a manifest.
export function parseCourseFile(text,filename='courses.json') {
  if(!filename.toLowerCase().endsWith('.csv'))return JSON.parse(text.replace(/^\uFEFF/,''));
  const rows=parseCsvRows(text),columns='offeringId,provider,programmeName,facts,provenance';
  if(rows.shift()?.join(',')!==columns)throw new Error('CSV columns: '+columns);
  return {version:1,records:rows.map((r,i)=>{
    if(r.length!==5)throw new Error(`CSV row ${i+2}: expected five fields.`);
    return {offeringId:Number(r[0]),provider:r[1],programmeName:r[2],facts:JSON.parse(r[3]),provenance:JSON.parse(r[4])};
  })};
}
