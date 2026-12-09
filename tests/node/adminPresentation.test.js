import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer as httpServer} from 'node:http';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {academicSections,adminText,paginationWindow,programmeLevels} from '../../src/adminPresentation.js';
let vite,ui,MemoryRouter;
before(async()=>{vite=await createServer({ssr:{resolve:{conditions:['module','import']},noExternal:['react-router-dom','react-router']},server:{middlewareMode:true,hmr:{server:httpServer()}},appType:'custom'});ui=await vite.ssrLoadModule('/src/AdminWorkspace.jsx');({MemoryRouter}=await vite.ssrLoadModule('react-router-dom'));});
after(async()=>{await vite?.close();});
test('admin navigation has three groups and unique destinations without a separate catalogue item',()=>{
  assert.deepEqual(ui.adminNavigation.map(g=>g.title),['Main','Academic Management','System']);
  const paths=ui.adminNavigation.flatMap(g=>g.items.map(i=>i[1]));assert.equal(paths.length,9);assert.equal(new Set(paths).size,9);assert.ok(!paths.includes('catalogue'));assert.ok(paths.includes('settings'));
  assert.deepEqual(academicSections.map(s=>s.key),['subject-packages','pathways','programmes','universities']);
});
test('catalogue keeps programme navigation active; academic landing remains accessible',()=>{
  const $=load(renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:['/admin/catalogue']},React.createElement(ui.AdminNavigation,{}))));
  assert.equal($('.side-link.active').length,1);assert.equal($('.side-link.active').attr('href'),'/admin/programmes');
  assert.equal($('a[href="/admin/academic-information"]').length,1);assert.equal($('.logout').length,1);
});
test('pagination keeps current page visible without inert ellipsis buttons',()=>{
  assert.deepEqual(paginationWindow(7,20),[1,6,7,8,20]);assert.deepEqual(paginationWindow(1,1),[1]);assert.deepEqual(paginationWindow(2,3),[1,2,3]);
});
test('university programme choices include five levels and do not misclassify national pathways',()=>{
  assert.deepEqual(programmeLevels,['CERTIFICATE','PRE_DIPLOMA','FOUNDATION','DIPLOMA','BACHELOR_DEGREE']);assert.ok(!programmeLevels.includes('STPM'));assert.ok(!programmeLevels.includes('MATRICULATION'));
  assert.equal(adminText('bm','Manage Programmes'),'Urus Program');assert.equal(adminText('en','CERTIFICATE'),'Certificate');
});
