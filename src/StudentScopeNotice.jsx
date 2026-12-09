import {useEducationLanguage} from './useEducationLanguage';
import {ACTIVE_STUDENT_FIELDS,scopeName} from '../shared/studentScope.js';
export default function StudentScopeNotice({historical=false}){
 const [language]=useEducationLanguage(),t=(bm,en)=>language==='bm'?bm:en;
 return <p className="career-notice" data-student-scope>{historical?t('Rekod asal dikekalkan. Pelan ini mengandungi bidang di luar skop semasa atau program yang pemetaannya belum disahkan.','Original record preserved. This plan contains fields outside the current scope or programmes whose subfield mapping is not confirmed.'):t('Skop semasa','Current scope')+': '+ACTIVE_STUDENT_FIELDS.map(f=>scopeName(f,language)).join(' · ')+'. '+t('Pilihan program mengikut bidang yang disokong; keputusan akademik dan penilaian minat asal dikekalkan.','Programme options follow supported fields; your original academic and interest results are preserved.')}</p>;
}
