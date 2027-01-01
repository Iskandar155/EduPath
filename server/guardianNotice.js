import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export const guardianPath='/privacy/guardian';
export const ollamaNotice=`EduPath — AI tempatan / Local AI

Pilihan sahaja. Pada komputer pengendali FYP, Ollama DeepSeek-R1 menyusun pilihan katalog berdasarkan bidang minat, mod dan julat gred berkaitan. Tiada permintaan AI luaran. Data akaun, keputusan, pelan tersimpan dan rekod persetujuan kekal pada komputer pengendali, bukan telefon. Pelajar bawah 18 tahun memerlukan kebenaran penjaga yang disahkan dan persetujuan pelajar. Tarik balik melalui Tetapan atau hubungi pengendali untuk akses, pembetulan atau pemadaman. Pelan tersimpan tidak dipadam secara automatik. Semak cadangan bersama guru; bukan keputusan kemasukan.

Optional. On the FYP operator's computer, Ollama DeepSeek-R1 ranks catalogue options using the field, mode and relevant grade bands. No external AI requests. Account data, results, saved plans and consent records reside on the operator's computer, not the phone. Under 18s need verified guardian permission and student assent. Withdraw in Settings or contact the operator for access, correction or deletion. Withdrawal does not delete saved plans. Review suggestions with a teacher; these are not admissions decisions.`;
export const ollamaVersion='ollama-'+createHash('sha256').update(ollamaNotice).digest('hex').slice(0,24);
export const guardianNotice=readFileSync(new URL('../docs/deployment/guardian-privacy.md',import.meta.url),'utf8')
  .replaceAll('\r\n','\n').trim();
if(!guardianNotice)throw Error('Missing guardian notice');
export const guardianVersion='guardian-'+createHash('sha256').update(guardianNotice).digest('hex').slice(0,24);
