import pins from './spacePins5i.json' with {type:'json'};
import {siteDigest} from './uitmDigest.js';

// Site bindings only. Never transfer full-time rules to part-time offerings.
const rows=[
  [477,386,null,"f8bc41b57df3eb9d407c49cb575daac83a93bfdce2507d7b96463972d8f9cda2",12,null],
  [478,393,null,"9dcdd52d0197658eaa9fd1b403e980fc4c3cdef14ddff011b2c67985c726922a",12,null],
  [479,392,null,"fe8a840919a11cce0088883eb6d54f438faf5919a2a621dc39fe83284c0081ea",12,null],
  [481,385,null,"35d4e01b9bbbc8f952675d725c51121e520c82f2b5c32388db80b8b690d4b7fe",12,null],
  [482,396,null,"545a89afee2ce51a3f2d01660236df24d02bbf11db831dbc326345e83045f707",12,null],
  [483,390,null,"00f8bdd8cb2855a130231945b87dda612b27956048f3ae1d6378e28f6e7edbb2",12,null],
  [485,399,"UT6526003","e90d5636955ea6abde192e65831a425f33ca5b84bd2419f832b969bd932eb5df",13,null],
  [486,400,"UT6522002","a18f95ca7e16be3b7a799c85183a1c4e07350c0b1cb6332aabc71ce8eac5271d",13,null],
  [487,401,"UT6523001","33504016e5f21c1d02e44554b4c1f06c7d7b3aa48eb1493ac7540327358deef9",13,null],
  [488,403,"UT6523003","338e5bde47f92992cc15c70255b49c175c93704b2ec32963fd4d9473a49c9477",13,null],
  [489,404,"UT6521001","97409b5d65b2d9eb799b329b21ce7e336370845278d12d3d2a5202ed8d1d4be0",13,null],
  [490,408,"UT6524001","6091648b33ed7e16b819d7ec7ed5f8386450efdfa689259578af438e7362db19",13,null],
  [491,410,"UT6544001","bab283da56b7a529d94ca92c060930c95894d9541489384c6e273163066cca57",13,null],
  [492,415,"UT6481004","9647ace9564ebbf5240cb52275524f9adbc010769e2ef04b11d47f031b75d011",13,null],
  [493,416,"UT6481005","b8451c3009853ac018f987ed0b0fcf6b77431b509c58d06f312dccfe3e5dab85",13,null],
  [497,423,"UT6581004","65546a70160a1fbbfeb827f13c612e311a22afeb8334ac29f47922e1370ca74c",13,null],
  [504,449,"UT6344001","cea10b7dd57490dee50942e71b9539b956ba2cd4f548be9b2d3205711e52e9c4",13,null],
  [505,448,"UT6342001","86cea5f75ed205a5c3b1a5d8fb9c3537e63cff4aeb2099c6b79438ec82a60462",13,null],
  [506,447,"UT6345003","b0032be863c4a9dae8022a9750c844cf1de0633abfc057bc895afbf280eeb19c",13,null],
  [513,449,"UT6344001","9bdaf959da07555a07e70ac7f10488a47944054dda1209262bd24f91624c0901",14,null],
  [514,399,"UT6526003","0f151f12144f0b3fe0f126a30165485c05a421e829a235c3f5a2c8fe6b2430b7",14,null],
  [515,400,"UT6522002","840a09f9b06b57def2e26e4426b3a0b65279b697c92140ef730deb4be84f41d3",14,null],
  [516,401,"UT6523001","37eb663d627a2bca8ab5286c05468f7589cc427a5611f4d4984bafebabaa327e",14,null],
  [517,402,"UT6523002","48062de7d3952e23ca597ca83179d71754534952e8473e6368a669d9038d3855",14,null],
  [518,404,"UT6521001","4f7a9ba07c34598c0b6f597fb659fc408c29556689c2621c141085d2bc6d0652",14,null],
  [519,403,"UT6523003","6515995bdd1e81de4e38927150a0a89365397eed0b4dfe68af96f341736d6b2e",14,null],
  [520,408,"UT6524001","34c4e2902f7769064f2a9e4bc7848afc815a0b870febbffd9a5d75f25bb3afb8",14,null],
  [521,409,"UT6524002","2ebdced7bec098e5d96ae457a90d94fa436a0feca8e2b4157f54e5511e34347e",14,null],
  [522,411,"UT6524003","e480db892a2e31251d982afbedbb2aac57358aa1e714472c45b4fd9839a2658a",14,null],
  [523,410,"UT6544001","cfba49b6fd360ab0ae4abbbad762f4f08be51e54ec99e0f1c437d8f65cf1a9f0",14,null],
  [524,412,"UT6522001","a9f640b50fec95d15f958547eef06a820801471ea9fbd6cbbd1b284867cc24e0",14,null],
  [525,450,"UT6524004","3f138983f8d5185cc165736b7744245e39988f1a76e13e2d4fb74220f00bb4bc",14,"Kuala Lumpur"],
  [526,451,"UT6523004","e49f06f56ed0a3d90f5bfe68ab42dc24bd783c55d117279b88fd8264db7ce3c4",14,"Kuala Lumpur"],
  [527,452,"UT6521005","d726271dc3c652f5d04b88b1394bf30767eeed6df34e88e0a98d4a83535ee95b",14,"Kuala Lumpur"],
  [528,413,"UT6481006","03a426cb2204e4c13897fe5adee5e9de1abdca3c318df22999cc87ca83599c80",14,null],
  [529,414,"UT6481002","ca996588b84b40fc7eeadd62978ddae499d230ac8f68b5e87dff5b4a51d00622",14,null],
  [530,415,"UT6481004","ac14ed68b7d2905382320dc9fc9dba8211d4f280aff6afc26acb2996c9f771c5",14,null],
  [531,416,"UT6481005","f0186a2851991b99aaa6845f7dcdb87c33498138e34a5864cb71c88fb134e2ad",14,null],
  [537,423,"UT6581004","c10cdfb173e010fdb73f53011b42e8bb6a8197d4f1797db7556d8bb3af888542",14,null],
  [546,413,"UT6481006","13892349249439d823fa268e1375667adf699c9e360c4610eb823e3e848e4776",14,"Kuala Lumpur"],
  [549,447,"UT6345003","19d1969a64c3372ee5bcfd9204b4a3456bc80288fd04d437c8a36d34125bcf86",14,null],
  [550,448,"UT6342001","e45f34041996f6bf1e28aa762718467511a80c6b51750835244dbfef3a0bbb4b",14,null]
];
const sources={
  12:['diploma-programme','36a74f1bed97e89ddcf4dccae8fe73aead3e3319278e0a79861dea3762019dad'],
  13:['degree-programme','bc3d6fa8fbb922c2f4bc444398205765a024365411ee26ce722373666244b14d'],
  14:['utmidp','11059cf7ae6f67c33683824c3472348a3539e0959c884357dd1a520e6d85a168']
};
export function reviewedDegree(o,requirements){
  const p=o.programme, pin=pins.find(r=>r.site===o.id);
  if(!pin||pin.id!==o.programmeId||pin.id!==p.id||pin.code!==p.officialCode||pin.name!==p.name||
    p.level!=='BACHELOR_DEGREE'||p.university?.universityCode!=='UTM'||(p.provider&&p.provider.code!=='UTM')||
    pin.hash!==siteDigest(o,requirements))return null;
  const idp=!!pin.pages,source=idp?14:13;
  const portal='https://space.utm.my/'+sources[source][0]+'/';
  if(o.sourceId!==source||o.source?.url!==portal||o.source.contentHash!==sources[source][1])return null;
  const base={provider:'UTM',checked:'2026-12-16',code:pin.code,portal,session:null,
    routes:['STPM','MATRICULATION','FOUNDATION','DIPLOMA','STAM']};
  if(!idp)return {...base,kind:'SPACE_PT_5I',scope:'GENERAL_ONLY',routes:[...base.routes,'DVM','APEL'],
    url:'https://space.utm.my/wp-content/uploads/2026/09/Sarjana-Muda-PT-1_compressed.pdf',
    sha256:'9b477dbbac12fb89719b1bd4e38907332c87a959e5767412fbbb1ca26975e864'};
  const links={STPM:pin.pages,MATRICULATION:pin.pages,FOUNDATION:pin.pages};
  if(pin.diploma.length)links.DIPLOMA=pin.diploma;
  return {...base,kind:'SPACE_IDP_5I',scope:'GENERAL_AND_LINKED_GUIDE',
    url:'https://space.utm.my/wp-content/uploads/2026/09/UTM-IDP-1_compressed.pdf',
    sha256:'b027ba3f9c11549e9ae431c9409eb68937e112ff3c4a90edcc7bb6520a0edd9c',
    guide:'https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf',
    guideHash:'ceb56062f2fefa4200153e107e656cacf6af5601f86b8d2e701f1e527d086fc4',
    links,routes:Object.keys(links),
    ...(pin.code==='UT6522001'?{diplomaRestrictionPage:37}:{}),
    cgpa:pin.cgpa,muet:pin.muet};
}
export function spaceReference(o){
  const p=o.programme;
  if(p.university?.universityCode!=='UTM'||o.academicSession!=null||
     !rows.some(([id,pid,code,key,source,campus])=>id===o.id&&pid===o.programmeId&&pid===p.id&&
       code===p.officialCode&&key===o.identityKey&&source===o.sourceId&&campus===o.campus))return null;
  const [slug,hash]=sources[o.sourceId];
  const url='https://space.utm.my/'+slug+'/';
  if(o.source?.url!==url||o.source.contentHash!==hash||
     o.studyMode!==(o.sourceId===14?'Full-time':'Part-time'))return null;
  if(p.level==='BACHELOR_DEGREE'&&o.sourceId!==12)
    return {kind:o.sourceId===14?'IDP_GENERAL':'ARCHIVE_ONLY',url,session:o.sourceId===14?null:'2023/2024'};
  if(o.sourceId!==12||p.level!=='DIPLOMA')return null;
  const group={386:'ENGINEERING',393:'ENGINEERING',392:'ENGINEERING',385:'COMPUTING',396:'MANAGEMENT',390:'ACCOUNTING'}[p.id];
  return {kind:'SPACE_DIPLOMA',group,session:null,
    url:'https://space.utm.my/wp-content/uploads/2025/10/Diploma-Separuh-Masa-Terkini_compressed.pdf#page=2',
    sha256:'870e86977874f0a597de9fedbdd28a287065284bb0a924a5e5b4f82e5de6aa39'};
}
