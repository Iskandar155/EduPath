import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
let vite,AccountMenu,MemoryRouter,accountMenuItems;
before(async()=>{
 vite=await createServer({ssr:{resolve:{conditions:['module','import']},noExternal:['react-router-dom','react-router']},server:{middlewareMode:true,hmr:false},appType:'custom'});
 const module=await vite.ssrLoadModule('/src/AccountMenu.jsx');AccountMenu=module.default;accountMenuItems=module.accountMenuItems;
 ({MemoryRouter}=await vite.ssrLoadModule('react-router-dom'));
});
after(async()=>{await vite?.close();});
const render=user=>load(renderToStaticMarkup(React.createElement(MemoryRouter,{},React.createElement(AccountMenu,{user,onLogout:()=>{}}))));
test('account trigger preserves full student name, actual class and avatar',()=>{
 const $=render({name:'Synthetic Student Example',avatar:'/uploads/actual-photo.png',studentProfile:{formClass:'3 Amanah'}});
 assert.equal($('.account-identity strong').text(),'Synthetic Student Example');assert.equal($('.account-identity small').text(),'3 Amanah');assert.equal($('.avatar').attr('src'),'/uploads/actual-photo.png');
 assert.ok($('.account-trigger').attr('aria-label').includes('Synthetic Student Example, 3 Amanah'));
});
test('entire profile trigger is a native accessible button, including chevron',()=>{
 const $=render({name:'Student'}),button=$('.account-trigger');assert.equal(button.prop('tagName'),'BUTTON');assert.equal(button.attr('type'),'button');assert.equal(button.attr('aria-haspopup'),'menu');assert.equal(button.attr('aria-expanded'),'false');assert.equal(button.find('.account-chevron').length,1);assert.equal($('[role=menu]').length,0);
});
test('missing profile data uses neutral fallback, not a fictional student identity',()=>{
 const $=render(null);assert.equal($('.account-identity strong').text(),'Pelajar');assert.equal($('.account-identity small').text(),'Pelajar');assert.equal($('.avatar img,img.avatar').length,0);assert.equal($('.account-placeholder').length,1);assert.ok(!$.text().includes('Synthetic Student'));
});
test('admin and student share the same trigger while retaining their real identity',()=>{
 const $=render({name:'Admin Binti Ahmad',role:'ADMIN',avatar:'/uploads/admin-photo.png',studentProfile:{formClass:'Must not appear'}});
 assert.equal($('.account-identity strong').text(),'Admin Binti Ahmad');assert.equal($('.account-identity small').text(),'Pentadbir Sistem');assert.equal($('.avatar').attr('src'),'/uploads/admin-photo.png');assert.equal($('.account-trigger').attr('aria-haspopup'),'menu');assert.equal($('.account-trigger').attr('aria-expanded'),'false');
});
test('role-specific menus only contain existing routes, without a fictional admin profile',()=>{
 assert.deepEqual(accountMenuItems('ADMIN').map(i=>i.href),['/admin/settings']);
 assert.deepEqual(accountMenuItems('STUDENT').map(i=>i.href),['/student/profile','/student/settings']);
});
