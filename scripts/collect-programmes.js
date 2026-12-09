// Read-only collection. Emits a manifest for review; NEVER writes to MySQL.
import { load } from 'cheerio';
import fs from 'node:fs/promises';
import { hash, manifestSchema } from '../server/catalogue.js';
const clean = v => v.replace(/\s+/g, ' ').trim();
const records = [], coverage = [];
const fields = { TECHNOLOGY: 'Computing & IT', HEALTH_SCIENCE: 'Health Sciences', ENGINEERING: 'Engineering', BUSINESS: 'Business & Management', CREATIVE: 'Arts & Design', EDUCATION_SOCIAL: 'Education' };
function classify(faculty, name) {
  // Faculty evidence, with explicit interdisciplinary exceptions. Ambiguous
  // applied-science, built-environment and management-of-technology entries
  // remain unclassified until programme descriptions have been reviewed.
  let category = /PERAKAUNAN|PENGURUSAN DAN PERNIAGAAN|PENGURUSAN DAN EKONOMI/i.test(faculty) ? 'BUSINESS'
    : /KEJURUTERAAN/i.test(faculty) ? 'ENGINEERING'
    : /KOMPUTER|COMPUTER/i.test(faculty) ? 'TECHNOLOGY'
    : /PERUBATAN|PERGIGIAN|FARMASI|SAINS KESIHATAN/i.test(faculty) ? 'HEALTH_SCIENCE'
    : /SENI LUKIS|MUZIK|SENI PERSEMBAHAN/i.test(faculty) ? 'CREATIVE'
    : /PENDIDIKAN|BAHASA|KEMANUSIAAN|PEMBANGUNAN MANUSIA/i.test(faculty) ? 'EDUCATION_SOCIAL' : null;
  if (/Pendidikan|with Education|Vocational Education/i.test(name)) category = 'EDUCATION_SOCIAL';
  return category ? { categories: [category], fieldOfStudy: fields[category], categoryEvidence: `Official faculty/programme education context: ${faculty}. Reviewed broad planning category; not admission eligibility.` } : {};
}
async function page(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const html = await response.text(), $ = load(html);
  return { $, source: { url, title: clean($('title').text()).slice(0,300) || url,
    retrievedAt: new Date().toISOString(), contentHash: hash(html), scope: 'OFFICIAL_DIRECTORY', evidence: '' } };
}
async function uitm(url, degree) {
  const { $, source } = await page(url); let faculty = '', level = degree ? 'BACHELOR_DEGREE' : 'DIPLOMA';
  const heading = clean($('body').text());
  const sessionMatch = heading.match(/SESI\s+([12])\s+(\d{4}\/\d{4})/i);
  const session = sessionMatch?.[2], intake = sessionMatch ? 'Sesi '+sessionMatch[1] : null;
  if (!session) throw new Error('UiTM session changed; manual review required.');
  let count = 0;
  $('tr').each((_, tr) => {
    const cells = $(tr).children('td');
    const texts = cells.map((i,e) => clean($(e).clone().find('.badge').remove().end().text())).get();
    if (texts.length === 1) {
      if (texts[0] === 'ASASI') level = 'FOUNDATION';
      else if (texts[0] === 'DIPLOMA') level = 'DIPLOMA';
      else if (degree) faculty = texts[0].replace(/^\d+\./, '').trim();
    }
    const index = texts.findIndex(t => /^[A-Z]{2,3}\d{3}$/.test(t));
    if (index < 0) return;
    if (index === 2) faculty = texts[1];
    const code = texts[index], name = texts[index + 1];
    if (!name || !faculty) throw new Error('Missing UiTM faculty/name');
    records.push({ provider: 'UiTM', sourceIdentity: code, officialCode: code, nameBm: name, level,
      faculty, ...classify(faculty, name), academicSession: session, intake, verificationStatus: 'VERIFIED',
      source: { ...source, scope: 'SESSION_PROGRAMME_LIST', evidence: `${session}; ${intake}; ${faculty}; ${code}; ${name}` } }); count++;
  });
  const published = $('.badge').get().reduce((n,e) => n + Number($(e).text()),0);
  if (published !== count) throw new Error(`UiTM reconciliation failed: ${count}/${published}`);
  coverage.push({ url, extracted: count, published, reconciled: true, scope: intake+' only, not every intake/campus' });
}
async function upsi() {
  const url = 'https://www.upsi.edu.my/fakulti/?lang=ms', { $, source } = await page(url);
  let faculty = '', level = null, count = 0;
  $('h2,h3,h4,h5,li').each((i,e) => {
    const name = clean($(e).text());
    if (/^Fakulti /i.test(name)) faculty = name;
    if (/^PRA-SISWAZAH \(DIPLOMA\)$/.test(name)) level = 'DIPLOMA';
    else if (/^PRA-SISWAZAH \(SARJANA MUDA\)$/.test(name)) level = 'BACHELOR_DEGREE';
    else if (/PASCA|PRA-DIPLOMA/.test(name)) level = null;
    if (e.tagName !== 'li' || !faculty || !level || !/^(Diploma |Ijazah Sarjana Muda |Sarjana Muda )/.test(name) || $(e).find('li').length) return;
    const officialName = name.replace(/\s*\(PROGRAM BARU\)$/, '');
    const href = $(e).find('a').attr('href');
    records.push({ provider: 'UPSI', sourceIdentity: `${href || url}#${faculty}/${officialName}`,
      nameBm: officialName, level, faculty, ...classify(faculty, officialName),
      source: { ...source, evidence: `${faculty}; ${name}; ${href || 'no detail link'}` } }); count++;
  });
  coverage.push({ url, extracted: count, reconciled: false, scope: 'Faculty directory; session/code verification pending' });
}
async function uthm(degree) {
  const url = 'https://study.uthm.edu.my/en/programmes-and-courses/list-of-' + (degree ? 'bachelor-degree' : 'diploma');
  const { $, source } = await page(url); const seen = new Set(); let count = 0;
  $('a').each((i,e) => {
    const name = clean($(e).text());
    if (!(degree ? /^Bachelor (of|in) / : /^Diploma of /).test(name)) return;
    const href = new URL($(e).attr('href'), url).href;
    if (seen.has(href)) return; seen.add(href);
    const li = $(e).closest('li'), full = clean(li.text()), bm = full.slice(name.length).trim().match(/^(?:Diploma |Sarjana Muda ).*$/)?.[0];
    records.push({ provider: 'UTHM', sourceIdentity: href, nameEn: name, nameBm: bm || null,
      level: degree ? 'BACHELOR_DEGREE' : 'DIPLOMA', source: { ...source, evidence: full || name } }); count++;
  });
  if (!degree && count !== 7) throw new Error('UTHM diploma reconciliation failed');
  coverage.push({ url, extracted: count, published: degree ? null : 7, reconciled: !degree, scope: 'Directory; Malaysian intake/session verification pending' });
}
async function space() {
  const url = 'https://space.utm.my/diploma/', { $, source } = await page(url), seen = new Set();
  $('h5').each((i,e) => {
    const name = clean($(e).text()); if (!/^Diploma in /.test(name) || seen.has(name)) return; seen.add(name);
    records.push({ provider: 'UTM', sourceIdentity: `${url}#${name}`, nameEn: name, level: 'DIPLOMA', managingUnit: 'UTMSPACE',
      source: { ...source, evidence: name } });
  });
  coverage.push({ url, extracted: seen.size, reconciled: false, scope: 'UTMSPACE programme specifications; intake pending' });
  const f = await page('https://space.utm.my/foundation/');
  if (!clean(f.$('body').text()).includes('full-time for one year')) throw new Error('Foundation details changed');
  records.push({ provider: 'UTM', sourceIdentity: f.source.url, nameEn: 'Foundation Programme', level: 'FOUNDATION',
    duration: '1 year (2 semesters)', studyMode: 'Full-time', managingUnit: 'UTMSPACE',
    source: { ...f.source, evidence: 'Foundation Programme; Engineering, Science, and Social Science; full-time for one year; two semesters (52 weeks). Streams are not separate invented programme codes.' } });
  coverage.push({ url: f.source.url, extracted: 1, reconciled: false, scope: 'Foundation programme; session pending' });
}
for(const [url,collect] of [
 ['https://online.uitm.edu.my/diploma.cfm',()=>uitm('https://online.uitm.edu.my/diploma.cfm',false)],
 ['https://online.uitm.edu.my/degree.cfm',()=>uitm('https://online.uitm.edu.my/degree.cfm',true)],
 ['https://www.upsi.edu.my/fakulti/?lang=ms',upsi],
 ['https://study.uthm.edu.my/en/programmes-and-courses/list-of-diploma',()=>uthm(false)],
 ['https://study.uthm.edu.my/en/programmes-and-courses/list-of-bachelor-degree',()=>uthm(true)],
 ['https://space.utm.my/',space]
]) {
 const start=records.length;
 try{await collect();}catch(e){records.splice(start);coverage.push({url,status:'FAILED',error:e.message,reconciled:false});}
}
const collected={manifest:manifestSchema.parse({version:1,records}),coverage};
const output=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
if(output){await fs.writeFile(output,JSON.stringify(collected,null,2),{flag:'wx'});console.log(JSON.stringify({output,records:records.length,coverage},null,2));}
else console.log(JSON.stringify(collected,null,2));
