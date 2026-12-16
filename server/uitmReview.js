import pins from './uitmPins5h.json' with {type:'json'};
import additional from './uitmPins5i.json' with {type:'json'};
import {siteDigest} from './uitmDigest.js';

// Independently inspected both October PDFs, pages 1–2. The live PDF no
// longer contains the APEL block in the original stored edition.
const revised=[
  {id:212,code:'EE222',name:'SARJANA MUDA KEJURUTERAAN ELEKTRONIK DENGAN KEPUJIAN',
    sha256:'c5905deea3a198e73123047d6fa8bf3b79d82d82c1199c82ef6a7977f56e4aac',
    sites:[[174,null,'8bdcb1d715336dd5e1359448f3e29e0ec624edd51aa930973dc9edc505faaaeb'],
      [1906,null,'3edc28a4a0909d31e24b3a864a67a38253ab96ffcd5beee88c490a151ce84d07']]},
  {id:213,code:'EE223',name:'SARJANA MUDA KEJURUTERAAN ELEKTRIK DENGAN KEPUJIAN',
    sha256:'7da9c46252855c66c405cc21e1f186971e1620a3cc3f52fdf095c40877668813',
    sites:[[175,null,'1d6c1a3eff6123bc5a74b578211c16ca0cb080ac032fa18324a69a312cb0200b'],
      [1907,null,'3a0f07b57a1ddb479e661f4a73138c5ec3aaded99629fed0fe7862613c244547']]}
].map(r=>({...r,level:'BACHELOR_DEGREE',url:'https://mediaserveroa.uitm.edu.my/prod/bpp_syarat/syarat/UITM-'+r.code+'.pdf'}));

const records=new Map([...pins,...revised,...additional].map(p=>[p.id,p]));
export function uitmReference(o,requirements){
  const p=o.programme, pin=records.get(p.id);
  if(!pin||o.programmeId!==p.id||p.officialCode!==pin.code||p.name!==pin.name||p.level!==pin.level||
     (p.provider?.code||p.university?.universityCode)!=='UiTM'||
     (p.university&&p.university.universityCode!=='UiTM'))return null;
  const site=pin.sites.find(([id])=>o.id===id);
  if(!site||site[2]!==siteDigest(o,requirements))return null;
  const routes=site[1]?[...new Set(site[1].map(([r])=>r))]:['DIPLOMA','MATRICULATION','FOUNDATION','STPM'];
  return {kind:site[1]?'UITM_PDF':'UITM_OCTOBER',code:pin.code,url:pin.url,sha256:pin.sha256,
    checked:pins.includes(pin)?'2026-12-15':'2026-12-16',routes,scope:'PROGRAMME_ONLY'};
}
