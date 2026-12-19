import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
let vite,Navigation,groups,MemoryRouter;
before(async()=>{vite=await createServer({ssr:{resolve:{conditions:['module','import']},noExternal:['react-router-dom','react-router']},server:{middlewareMode:true,hmr:false},appType:'custom'});const m=await vite.ssrLoadModule('/src/StudentNavigation.jsx');Navigation=m.default;groups=m.studentNavigation;({MemoryRouter}=await vite.ssrLoadModule('react-router-dom'));});
after(async()=>{await vite?.close();});
const render=path=>load(renderToStaticMarkup(React.createElement(MemoryRouter,{initialEntries:[path]},React.createElement(Navigation,{onNavigate:()=>{},onLogout:()=>{}}))));
test('student navigation keeps all ten routes in the requested group order',()=>{
 assert.deepEqual(groups.map(g=>g.title),['MAIN','PLANNING','SYSTEM']);
 assert.deepEqual(groups.map(g=>g.items.map(i=>i[0])),[['Dashboard','My Profile','Academic Results','Career Assessment'],['Education Roadmap','Universities','Recommendation History','My Favorites','My Reminders'],['Settings']]);
 const routes=groups.flatMap(g=>g.items.map(i=>i[1]));assert.equal(new Set(routes).size,10);assert.ok(routes.every(p=>p.startsWith('/student/')));
});
test('one active link for each student route, including nested roadmap pages',()=>{
 for(const path of [...groups.flatMap(g=>g.items.map(i=>i[1])),'/student/roadmap/123','/student/roadmap?plan=123']){
  const $=render(path);assert.equal($('a[aria-current=page]').length,1);assert.equal($('a.active').length,1);
  assert.equal($('a.active').attr('href'),path.startsWith('/student/roadmap')?'/student/roadmap':path);
 }
});
test('System ends with a real logout button and every menu icon has equal dimensions',()=>{
 const $=render('/student/dashboard');assert.deepEqual($('.student-nav-group h2').map((_,e)=>$(e).text()).get(),['MAIN','PLANNING','SYSTEM']);
 assert.equal($('.student-nav-system').children().last().attr('type'),'button');assert.equal($('.student-nav-system button').text(),'Logout');
 assert.equal($('.student-menu-item>svg').length,11);$('.student-menu-item>svg').each((_,e)=>{assert.equal($(e).attr('width'),'20');assert.equal($(e).attr('height'),'20');assert.equal($(e).attr('aria-hidden'),'true');});
 assert.equal($('.student-nav-scroll a').length,9);assert.equal($('.student-nav-system a').attr('href'),'/student/settings');
});
