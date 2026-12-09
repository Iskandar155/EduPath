import {load} from 'cheerio';
// English and Malay versions of the same reviewed programme-specific fields.
// Ignore footer/contact campus addresses entirely.
export function uitmCampusFields(html){
 const $=load(html),t=$('#sp-main-body').text().replace(/\s+/g,' ').trim();
 const campus=t.match(/Lokasi Penawaran\s*:\s*Kampus (.*?)\s+Kod Akreditasi/i)?.[1];
 const duration=t.match(/Tempoh Program\s*:\s*(\d+\s+semester)/i)?.[1];
 const fullTime=/Mod Pengajian\s*:\s*Sepenuh Masa/i.test(t);
 return {campus:campus?'UiTM '+campus+' Campus':null,duration:duration||null,fullTime};
}
