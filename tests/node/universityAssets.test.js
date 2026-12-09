import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'vite';
import {createServer as createHttpServer} from 'node:http';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {universityAsset,universityAssets} from '../../src/universityAssets.js';
let vite,View,Media;
before(async()=>{vite=await createServer({server:{middlewareMode:true,hmr:{server:createHttpServer()}},appType:'custom'});View=(await vite.ssrLoadModule('/src/StudentProgrammeView.jsx')).default;Media=await vite.ssrLoadModule('/src/UniversityMedia.jsx');});
after(async()=>{await vite?.close();});
test('four exact university codes map to local assets, never infer from programme names',()=>{
  assert.deepEqual(Object.keys(universityAssets).sort(),['UITM','UPSI','UTHM','UTM']);
  assert.equal(universityAsset(' uitm ').code,'UiTM');
  for(const unknown of ['KPM','UT','',null,'UTM degree'])assert.equal(universityAsset(unknown),null);
});
test('original assets match recorded checksums and truthful source provenance',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../../docs/university-images/assets.json',import.meta.url)));
  assert.equal(manifest.assets.length,8);
  for(const row of manifest.assets){const bytes=await readFile(new URL('../../public'+row.file,import.meta.url));assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);if(row.sourceType==='USER_PROVIDED'){assert.equal(row.university,'UTHM');assert.equal(row.type,'campus');assert.equal(row.source,'user-provided:UTHMPIC.jpg');}else assert.match(new URL(row.source).hostname,/(uitm\.edu\.my|upsi\.edu\.my|uthm\.edu\.my|utm\.my)$/);}
});
test('roadmap provider logo follows actual course provider without changing facts or requirements',()=>{
  for(const code of ['UiTM','UPSI','UTHM','UTM','KPM']) {
    const course={programme:{name:'Existing programme',provider:{code}},facts:{campus:'Recorded campus',duration:'3 years'},requirements:[]};
    const before=JSON.stringify(course),$=load(renderToStaticMarkup(React.createElement(View,{course,showUniversityLogo:true})));
    assert.equal($('.university-logo img').length,code==='KPM'?0:1);assert.equal($('[data-programme-field=campus] dd').text(),'Recorded campus');assert.equal(JSON.stringify(course),before);
    if(code!=='KPM')assert.equal($('.university-logo img').attr('src'),universityAsset(code).logo);
  }
});
test('official website cards and campus attribution use university-owned links',()=>{
  for(const a of Object.values(universityAssets)) {
    const $=load(renderToStaticMarkup(React.createElement(Media.UniversityWebsite,{code:a.code})));
    assert.equal($('a').attr('href'),a.website);assert.equal($('a').attr('rel'),'noopener noreferrer');
    const photo=load(renderToStaticMarkup(React.createElement(Media.UniversityCampus,{code:a.code})));
    assert.equal(photo('a').attr('href'),a.campusPage);assert.equal(photo('img').attr('src'),a.campus);assert.ok(photo('img').attr('alt'));
    if(a.code==='UTHM'){assert.equal(photo('a').length,0);assert.match(photo('figcaption').text(),/Photo supplied by the user/);assert.match(photo('img').attr('alt'),/residential college/);assert.match(photo('img').attr('style'),/object-position:50% 100%/);}
  }
});
