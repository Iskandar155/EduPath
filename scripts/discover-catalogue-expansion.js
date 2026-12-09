// Research only: every listed row is retained; ambiguous matches are never merged.
import 'dotenv/config';
import fs from 'node:fs/promises';
import {load} from 'cheerio';
import {PrismaClient} from '@prisma/client';
import {hash,recordSchema,previewImport} from '../server/catalogue.js';
const db=new PrismaClient(),clean=v=>(v||'').replace(/\s+/g,' ').trim();
const sources=[],discovered=[],links=[];
async function page(url,provider) {
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const html=await response.text(),$=load(html),source={url,title:clean($('title').text()).slice(0,300)||url,retrievedAt:new Date().toISOString(),contentHash:hash(html),scope:'OFFICIAL_DIRECTORY',evidence:''};
  $('a[href]').each((_,e)=>{const title=clean($(e).text());if(/syarat|requirement|brochure|brosur|prospect|kampus|campus|faculty|fakulti|programme|program|ijazah|sarjana|diploma|asasi/i.test(title)){
    try{const href=new URL($(e).attr('href'),url);if(href.protocol==='https:'&&href.href!==url&&!href.hash)links.push({provider,parent:url,title,url:href.href});}catch{}}});
  return {$,source};
}
async function run(provider,url,extract) {
  const start=discovered.length;
  try{const p=await page(url,provider);await extract(p);sources.push({provider,url,status:'READ',listed:discovered.length-start,hash:p.source.contentHash});}
  catch(e){discovered.splice(start);sources.push({provider,url,status:'FAILED',error:e.message});}
}
try {
  await run('UiTM','https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat',({$,source})=>{
    let faculty='';const seen=new Set();
    $('tr').each((_,tr)=>{
      const cells=$(tr).children('td,th'),texts=cells.map((i,e)=>clean($(e).text())).get();
      if(texts.length===1&&/Fakulti|Akademi|Kolej|Pusat/i.test(texts[0]))faculty=texts[0].replace(/^[A-Z]+\s*-\s*/,'');
      if(texts.length<2)return;
      const code=texts[0].match(/^([A-Z]{2,3})\s*(\d{3})\b/),name=texts[1].replace(/\s*#\s*$/,'');
      const level=/^ASASI\b/i.test(name)?'FOUNDATION':/^DIPLOMA\b/i.test(name)?'DIPLOMA':/^(?:IJAZAH )?SARJANA MUDA\b/i.test(name)?'BACHELOR_DEGREE':null;
      if(!code||!level)return;const officialCode=code[1]+code[2];
      if(seen.has(officialCode))return;seen.add(officialCode);
      discovered.push(recordSchema.parse({provider:'UiTM',sourceIdentity:officialCode,officialCode,nameBm:name,level,faculty:faculty||null,
        source:{...source,evidence:`${texts[0]}; ${name}; ${faculty}. Directory does not state an intake/session.`}}));
    });
  });
  for(const [url,mode] of [['https://space.utm.my/diploma-programme/','Part-time'],['https://space.utm.my/degree-programme/','Part-time'],['https://space.utm.my/utmidp/','Full-time']]) {
    await run('UTM',url,({$,source})=>{
      const seen=new Set();$('li,p,h5').each((_,e)=>{
        if($(e).find('li').length)return;
        const copy=$(e).clone();copy.find('br').replaceWith('\n');
        for(const line of copy.text().split('\n')) {const name=clean(line);
        if(!/^(Diploma (?:in|of) |Bachelor (?:of|in) )/i.test(name)||name.length>300||seen.has(name.toLowerCase()))continue;
        seen.add(name.toLowerCase());discovered.push(recordSchema.parse({provider:'UTM',sourceIdentity:url+'#'+name,nameEn:name,
          level:/^Diploma/i.test(name)?'DIPLOMA':'BACHELOR_DEGREE',studyMode:mode,managingUnit:'UTMSPACE',
          source:{...source,evidence:`${mode}; ${name}. Session and campus require independent evidence.`}}));}
      });
    });
  }
  // Inventory every campus/faculty/programme link on these directories, even
  // when the actual listing is in a PDF or image that needs manual review.
  for(const [provider,url] of [
    ['UTHM','https://amo.uthm.edu.my/index.php/kemasukan/warganegara/senarai-dan-syarat-program'],
    ['UTHM','https://www.uthm.edu.my/en/latest-info/permohonan-kemasukan-program-pengajian-sarjana-muda-uthm-semester-ii-sesi-akademik-2026-2027'],
    ['UPSI','https://kemasukan.upsi.edu.my/'],['UPSI','https://www.upsi.edu.my/fakulti/?lang=ms'],
    ['UTM','https://space.utm.my/admission-apply-now/'],['UTM','https://admission.utm.my/']])await run(provider,url,()=>{});
  const existing=await db.degreeProgramme.findMany({where:{catalogueKey:{not:null}},include:{provider:true}});
  const normalize=v=>clean(v).toLowerCase();
  const newRecords=[],reconciliation=[];
  for(const r of discovered) {
    const codeMatch=r.officialCode&&existing.find(p=>p.provider.code===r.provider&&p.level===r.level&&p.officialCode===r.officialCode);
    const nameMatches=existing.filter(p=>p.provider.code===r.provider&&p.level===r.level&&[p.name,p.nameBm,p.nameEn].some(n=>n&&normalize(n)===normalize(r.nameBm||r.nameEn)));
    const matched=codeMatch||nameMatches[0];
    reconciliation.push({provider:r.provider,code:r.officialCode,name:r.nameBm||r.nameEn,level:r.level,existingId:matched?.id||null,
      status:codeMatch?'CODE_MATCH':nameMatches.length?'NAME_REVIEW_REQUIRED':r.officialCode?'MISSING_IDENTITY':'UNRESOLVED_IDENTITY',source:r.source.url});
    // Missing identity only. Existing-name matches are reviewed manually for
    // mode/campus equivalence instead of risking duplicate programmes.
    if(!matched&&r.officialCode)newRecords.push(r);
  }
  const manifest={version:1,records:newRecords};
  const preview=newRecords.length?await previewImport(db,manifest):null;
  const report={generatedAt:new Date().toISOString(),databaseWrites:0,completenessVerified:false,sources,
    links:[...new Map(links.map(l=>[l.provider+'|'+l.url,l])).values()],discovered,reconciliation,manifest,preview};
  const output=process.argv.find(a=>a.startsWith('--out='))?.slice(6)||'docs/catalogue-expansion-discovery.json';
  await fs.writeFile(output,JSON.stringify(report,null,2));
  console.log(JSON.stringify({output,listed:discovered.length,missingIdentities:newRecords.length,preview:preview?.counts,sources,
    byProvider:Object.fromEntries(['UiTM','UPSI','UTHM','UTM'].map(p=>[p,{listed:discovered.filter(r=>r.provider===p).length,missing:newRecords.filter(r=>r.provider===p).length}]))},null,2));
}finally{await db.$disconnect();}
