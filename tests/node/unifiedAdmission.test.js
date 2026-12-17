import test from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import {writeUnifiedReport} from '../../server/unifiedReport.js';

// Synthetic frozen snapshot, not catalogue data. Capture PDFKit's actual text and link calls.
function render(offer,language){
  const plan={selection:{field:'ENGINEERING'},request:{mode:'CUSTOM'},academicEvidence:{results:[]},
    preparation:[],careers:[],postSpm:[],degrees:[{programmeId:1,name:'Test award',officialCode:'TEST',
      level:'BACHELOR_DEGREE',university:{code:'UTHM'},offerings:[offer]}]};
  const before=structuredClone(plan);
  const doc=new PDFDocument(),lines=[],links=[];
  const text=doc.text.bind(doc);
  doc.text=(s,options)=>{lines.push(s);if(options.link)links.push(options.link);return text(s,options);};
  writeUnifiedReport(doc,plan,language);
  doc.end();
  assert.deepEqual(plan,before);
  return {content:lines.join('\n'),links};
}
const base={offeringId:42,facts:{campus:'Test campus'},requirements:[]};
const url='https://study.uthm.edu.my/test-fixture';

test('a conflicting award review overrides even an exact site and official URL',()=>{
  const offer={...base,planning:{subjects:[],admission:{status:'NOT_VERIFIED'}},
    requirements:[{offeringId:42,qualificationRoute:'STPM',scope:'GENERAL',sourceUrl:url,
      verificationStatus:'UNVERIFIED',conditions:{officialText:'Disputed text'}}]};
  const {content,links}=render(offer,'en');
  assert.match(content,/Requirements not yet verified/);
  assert.doesNotMatch(content,/Disputed text|Conditions appendix/);
  assert.deepEqual(links,[]);
});

test('saved guide notes without raw requirement rows are not labelled unavailable in either language',()=>{
  const offer={...base,planning:{subjects:[],admission:{status:'PARTIALLY_VERIFIED',
    reference:{url,code:'TEST',pages:[15,44,66]}}}};
  for(const language of ['en','bm']){
    const {content,links}=render(offer,language);
    assert.match(content,language==='bm'?/Lihat nota sumber/:/See source notes/);
    assert.match(content,/MUET/);
    assert.ok(links.includes(url+'#page=44'));
    assert.doesNotMatch(content,/Requirements unavailable|Syarat tidak tersedia/);
  }
});

test('pre-planning snapshots retain their own conditions, not other sites or sessions',()=>{
  const clause={offeringId:42,qualificationRoute:'STPM',scope:'GENERAL',sourceUrl:url,
    conditions:{officialText:'Saved text only'}};
  const other={...clause,qualificationRoute:'DIPLOMA',conditions:{officialText:'Unrelated text'}};
  const {content,links}=render({...base,requirements:[clause,{...other,offeringId:43},
    {...other,academicSession:'Other'},{...other,conditions:{...other.conditions,programmeCode:'OTHER'}}]},'en');
  assert.match(content,/Conditions appendix/);
  assert.match(content,/Saved text only/);
  assert.deepEqual(links,[url]);
  assert.doesNotMatch(content,/Unrelated text|Conditions by route: .*Diploma/);
  assert.match(render(base,'bm').content,/Syarat kemasukan belum disahkan\./);
});
