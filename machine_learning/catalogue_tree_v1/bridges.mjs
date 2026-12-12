// Curriculum leads, not admissions, verified teaching at a particular intake or
// researcher approvals. Never use a title match to assign subject emphasis.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fiveFieldFingerprint} from '../../server/fiveFieldCourseModel.js';

function pinned(path,digest){
  const bytes=readFileSync(new URL(path,import.meta.url));
  if(createHash('sha256').update(bytes).digest('hex')!==digest)throw Error('Evidence revision changed');
  return JSON.parse(bytes);
}
const inventory=pinned('../course_coverage_v2/catalogue-2026-12-08/visible-courses.json','09dff6162ed02112d1654a6815783e0183d9e411881e053d828f93db57f0fffe');
const registry=pinned('../course_coverage_v2/review-v2/registry-v2.json','cd63eaa819978f7b83743e94654f0a8e79d167176548b217d9f661f0831c6728');
const sources=Object.fromEntries(registry.mappings.flatMap(m=>m.sources.map(s=>[s.id,s])));
const f3math={...sources['form3-math'],locator:'PDF p.70, standards 7.1.1-7.2.1: orthographic projections'};
const f3science={...sources['form3-science'],locator:'PDF pp.82-83, standards 6.2.1-6.2.2: step-up and step-down transformers'};
const extra=[];
function bridge(pid,oid,code,campus,subject,refs,topic,limit){
  const p=inventory.find(c=>c.programmeId===pid);
  const o=p?.offerings.find(o=>o.offeringId===oid);
  if(!o||p.officialCode!==code||o.facts.campus!==campus||!refs.every(s=>s?.sha256&&s.url&&s.locator))throw Error('Unmatched curriculum evidence');
  extra.push({key:pid+':'+oid,field:p.field,level:p.level,subjects:[subject],topic,
    fingerprint:fiveFieldFingerprint(p,o),sources:refs,limitations:[limit,'Partial topic overlap only. Whole-subject grade is a research proxy; school copies not authenticated against the current master.']});
}
const uncertain='Undated intake. Curriculum applicability to this session needs confirmation.';
bridge(64,1608,'BA111','UiTM KAMPUS SEGAMAT, JOHOR','MATH',
  [sources['uitm-business'],sources['uitm-mat112'],sources['form3-math']],'MAT112: savings interest',uncertain);
// Each named site is explicitly listed on the faculty page with the common
// programme structure. No extension to other campuses or a specific study mode.
for(const [oid,location] of [[619,'Dungun Campus'],[633,'Sg. Petani, Kedah'],[634,'Machang, Kelantan'],
    [635,'Segamat, Johor'],[636,'Tapah, Perak'],[637,'Kota Samarahan, Sarawak'],
    [638,'Jengka, Pahang'],[639,'Alor Gajah, Melaka'],[640,'Kota Kinabalu, Sabah']]){
  bridge(40,oid,'AC110','UiTM '+location,'MATH',
    [{...sources['uitm-accounting'],locator:'Branch list: '+location+'; common structure semester 1 MAT112'},
      sources['uitm-mat112'],sources['form3-math']],'MAT112: savings interest','Programme-wide plan, not confirmation of campus delivery. '+uncertain);
}
for(const [pid,oid,code,id,pages,module,subject,sha256] of [
 [319,281,'UB4526001','DAA','23,29','DAC11703','MATH','4f1e1f1a8e65bf4492ff7dc0cb8d38ab4b7ebffba43002d7636479f68f0781c3'],
 [320,282,'UB4522001','DAE','26,35','DAE12103','SCI','c7a8c3c50947afb986764c6560bd0809c32548b3396acde159679249c0f8d1f7'],
 [321,283,'UB4521002','DAM','25,34','DAM12803','SCI','d159089e5b6fbbd108290eb892eb6e74166df50bc2d108bed750b3ee5d367996'],
 [324,286,'UB4524001','DAK','24,34','DAK10502','MATH','da62d8394c40534ccc82fec9e7c3d73b8a6f7de9ce37e964c20467e503e7a048']
]){
  const math=subject==='MATH';
  bridge(pid,oid,code,'UTHM Pagoh Campus',subject,[{id,url:'https://ceds.uthm.edu.my/images/akademik/proforma/20252026/'+id+'.pdf',
    sha256,locator:'2025/26 curriculum and synopsis, PDF pp.'+pages+' '+module},math?f3math:f3science],
    module+(math?': orthographic projection':': transformers'),'2025/26 proforma, single mapped Pagoh reference. '+uncertain);
}
bridge(406,368,'UT6521003','UTM Johor Bahru','MATH',[{id:'FKM-2026',
  url:'https://mech.utm.my/wp-content/uploads/2026/10/Compiled-Finalized-Handbook-Undergraduate-20262027-V13.pdf',sha256:'f22aaf0ca46fcc38ca6fdb9c4ac137ee4e3409a578c97eab2a525bbdc1832aca',
  locator:'Manufacturing, JB, 2026/27: PDF pp.58,63,71; SKMJ 1503'},f3math],
  'SKMJ 1503: orthographic projection','One module only; not a claim that other subjects are irrelevant.');
export default extra;
