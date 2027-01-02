import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export const guardianPath='/privacy/guardian';
export function guardianWorker(env){
  return env.EDUPATH_ROADMAP_WORKER==='true'&&env.EDUPATH_EXHIBITION==='true'&&
    env.EDUPATH_RAILWAY_STUDENTS==='true'&&env.DEEPSEEK_STUDENT_ENABLED==='true'&&
    env.DEEPSEEK_MINOR_LIVE_ENABLED!=='true'&&env.DEEPSEEK_DEMO_ENABLED==='false'&&
    ['15','16','17'].includes(env.EDUPATH_MINOR_MIN_AGE);
}
export const workerGuardianNotice=`EduPath — Ollama · 16–17

AI pilihan. Gunakan gred rekaan sahaja. Selepas pengesahan umur, identiti dan tanggungjawab penjaga, penjaga dan pelajar mesti membaca notis ini bersama dan bersetuju secara berasingan. Railway (AS) menyimpan akaun, keputusan, pelan dan persetujuan. Hanya bidang, mod dan pilihan katalog termasuk kategori bukti dihantar melalui HTTPS ke komputer pembangun FYP untuk disusun oleh Ollama DeepSeek-R1. Tiada identiti, gred atau jawapan dihantar ke model. Tiada API AI luar. Minat mungkin sensitif. Semak dengan guru; bukan keputusan kemasukan. Boleh menolak atau menarik balik melalui Tetapan; pelan tersimpan kekal. Hubungi pembangun di gerai untuk semakan, pembetulan, penarikan atau pemadaman. Cadangan simpanan: hingga 30 hari selepas pameran.

Optional AI. Use fictional grades only. After independent age, guardian identity and responsibility checks, guardian and student must review this together and consent separately. Railway (US) hosts accounts, results, plans and permissions. Only field, mode and catalogue options including evidence categories travel over HTTPS to the FYP developer's laptop for Ollama DeepSeek-R1 ranking. No identity, grades or answers go to the model. No external AI API. Interests may be sensitive. Review with a teacher; this is not an admission decision. Decline or withdraw in Settings; saved plans remain. Contact the developer at the booth for review, correction, withdrawal or deletion. Proposed retention: until 30 days after the exhibition.`;
const versionOf=text=>'worker-guardian-'+createHash('sha256').update(text).digest('hex').slice(0,24);
export const workerGuardianVersion=versionOf(workerGuardianNotice);
const expandedNotice=workerGuardianNotice.replace('16–17','15–17');
export function workerPolicy(env){
  return guardianWorker(env)&&env.EDUPATH_MINOR_MIN_AGE==='15'
    ? {version:versionOf(expandedNotice),text:expandedNotice}
    : {version:workerGuardianVersion,text:workerGuardianNotice};
}
export const ollamaNotice=`EduPath — AI tempatan / Local AI

Pilihan sahaja. Pada komputer pengendali FYP, Ollama DeepSeek-R1 menyusun pilihan katalog berdasarkan bidang minat, mod dan julat gred berkaitan. Tiada permintaan AI luaran. Data akaun, keputusan, pelan tersimpan dan rekod persetujuan kekal pada komputer pengendali, bukan telefon. Pelajar bawah 18 tahun memerlukan kebenaran penjaga yang disahkan dan persetujuan pelajar. Tarik balik melalui Tetapan atau hubungi pengendali untuk akses, pembetulan atau pemadaman. Pelan tersimpan tidak dipadam secara automatik. Semak cadangan bersama guru; bukan keputusan kemasukan.

Optional. On the FYP operator's computer, Ollama DeepSeek-R1 ranks catalogue options using the field, mode and relevant grade bands. No external AI requests. Account data, results, saved plans and consent records reside on the operator's computer, not the phone. Under 18s need verified guardian permission and student assent. Withdraw in Settings or contact the operator for access, correction or deletion. Withdrawal does not delete saved plans. Review suggestions with a teacher; these are not admissions decisions.`;
export const ollamaVersion='ollama-'+createHash('sha256').update(ollamaNotice).digest('hex').slice(0,24);
export const guardianNotice=readFileSync(new URL('../docs/deployment/guardian-privacy.md',import.meta.url),'utf8')
  .replaceAll('\r\n','\n').trim();
if(!guardianNotice)throw Error('Missing guardian notice');
export const guardianVersion='guardian-'+createHash('sha256').update(guardianNotice).digest('hex').slice(0,24);
