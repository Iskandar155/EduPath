import pins from './guidePins5h.json' with {type:'json'};
import {siteDigest} from './uitmDigest.js';

const utm={url:'https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf',
  sha256:'ceb56062f2fefa4200153e107e656cacf6af5601f86b8d2e701f1e527d086fc4',session:'2026/2027'};
const sources={
  UITM_AC120:{url:'https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-AC120.pdf',
    sha256:'09638df8535dd906e758b7bfecf5f51ebcb3ea9ed07ac2b41391dbd04a67d60f'},
  UTM_FOUNDATION:{url:'https://space.utm.my/foundation/',section:'Entry requirements'},
  SPACE_DIPLOMA:{url:'https://space.utm.my/wp-content/uploads/2025/10/Diploma-Separuh-Masa-Terkini_compressed.pdf#page=2',
    sha256:'870e86977874f0a597de9fedbdd28a287065284bb0a924a5e5b4f82e5de6aa39'},
  UTHM_FSKTM:{url:'https://fsktm.uthm.edu.my/?page_id=1320',section:'UB6481002/BIP'},
  UTHM_IOT:{url:'https://fkee.uthm.edu.my/images/2026/programmeOffered/BTech-IoT-FKEE%20UTHM%20Brochure.pdf'},
  UTM_LOCAL:utm,
  UTM_CONFLICT:utm,
  // Archived programme pages only. Live URL returned HTML on this check.
  UPSI_LOCAL:{url:'https://kemasukan.upsi.edu.my/wp-content/uploads/2026/06/FKMT.pdf',
    sha256:'6812fe4579e3c32d2fca5dc9107b7eb8025b546254e71c8a8cdac25a1350cb4e',archive:true},
  KPM_GUIDE:{url:'https://www.moe.gov.my/storage/files/shares/Bahagian%20dan%20Unit/Bahagian%20Matrikulasi/Program%20Matrikulasi%2013022025.pdf',
    sha256:'90f40bf1049a334219060fe0becf301d97f6acea8e3600356be1545abd7db360'},
  SPACE_BBA:{url:'https://space.utm.my/bba/',section:'FAQ 3'},
  UTHM_LOCAL:{url:'https://study.uthm.edu.my/images/requirement/2026/BUKU%20-%20SYARAT%20KEMASUKAN%20FULL%20VERSION%20-%2020260315_compressed.pdf',
    sha256:'2c5d710f21d107c4899a7f6c2956cfc00683391e1611f78cf53753213a27a538'}
};
const additional=[
  {"id":421,"site":383,"name":"SARJANA MUDA UKUR BAHAN DENGAN KEPUJIAN","hash":"74b243f227ea60d770f95ec30499602d81d7f6ae2061d05121273d5a89ed48e6","code":"UT6526001","kind":"UTM_LOCAL","provider":"UTM","level":"BACHELOR_DEGREE","links":{"STPM":[68],"MATRICULATION":[68],"FOUNDATION":[68],"DIPLOMA":[69,70,71]}},
  {"id":426,"site":388,"name":"SARJANA MUDA SAINS PENTADBIRAN DAN PEMBANGUNAN TANAH DENGAN KEPUJIAN","hash":"a399e721621e2774ce2868b4a7c173d874a770d89b4ff39cc957b1312f87589e","code":"UT6341002","kind":"UTM_LOCAL","provider":"UTM","level":"BACHELOR_DEGREE","links":{"STPM":[79],"MATRICULATION":[79],"FOUNDATION":[79],"DIPLOMA":[80,81]}}
];
const byOffering=new Map([...pins,...additional].map(r=>[r.site,r]));
export function guideReference(o,requirements){
  const p=o.programme,pin=byOffering.get(o.id);
  if(!pin||pin.id!==p.id||o.programmeId!==p.id||pin.code!==p.officialCode||pin.name!==p.name||
     pin.level!==p.level||pin.provider!==(p.provider?.code||p.university?.universityCode)||
     (p.university&&p.university.universityCode!==pin.provider)||pin.hash!==siteDigest(o,requirements))return null;
  return {...sources[pin.kind],kind:pin.kind,provider:pin.provider,code:pin.code,checked:'2026-12-16',
    scope:'PROGRAMME_ONLY',routes:Object.keys(pin.links),links:pin.links, ...(pin.group?{group:pin.group}:{})};
}
