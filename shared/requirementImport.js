// Deliberately simple interchange: one reviewed requirement JSON object per CSV row.
// Quoted commas, escaped quotes and embedded newlines are supported.
export function parseRequirementFile(text, filename='requirements.json') {
  if(!filename.toLowerCase().endsWith('.csv'))return JSON.parse(text.replace(/^\uFEFF/,''));
  const rows=parseCsvRows(text);
  const headers=rows.shift();
  if(!headers||headers.join(',')!=='offeringId,provider,programmeName,requirement')throw new Error('CSV columns: offeringId,provider,programmeName,requirement');
  return {version:1,records:rows.map((r,i)=>{if(r.length!==4)throw new Error(`CSV row ${i+2}: expected four fields.`);
    return {offeringId:Number(r[0]),provider:r[1],programmeName:r[2],requirement:JSON.parse(r[3])};})};
}
export function parseCsvRows(text) {
  const rows=[];let row=[],field='',quoted=false;
  text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(c===','&&!quoted){row.push(field);field='';}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field='';}
    else field+=c;
  }
  if(quoted)throw new Error('CSV has an unclosed quoted field.');
  row.push(field);if(row.some(v=>v.trim()))rows.push(row);
  return rows;
}
