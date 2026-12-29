import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {createApp} from '../../server/index.js';
import {issueSession} from '../../server/authSecurity.js';
import {adminSchemas,idSchema} from '../../server/validation.js';

async function fixture(t) {
  const dir=await mkdtemp(join(tmpdir(),'edupath-photo-'));
  t.after(()=>rm(dir,{recursive:true}));
  const secret=randomUUID(),pass=randomUUID();
  const rows=['STUDENT','STUDENT','ADMIN'].map((role,i)=>({
    id:i+1,role,status:'ACTIVE',sessionVersion:0,revokedSessions:[],avatar:null,email:randomUUID()+'@example.invalid',
    password:bcrypt.hashSync(pass,4),studentProfile:{icNumber:'private-fixture',bio:'private-fixture'}
  }));
  const find=({where})=>rows.find(r=>Object.entries(where).every(([k,v])=>r[k]===v));
  const user={
    findUnique:async q=>structuredClone(find(q)),findFirst:async q=>structuredClone(find(q)),
    async update(q){
      if(rows.some(r=>r.email===q.data.email && r.id!==q.where.id))throw Object.assign(new Error(),{code:'P2002'});
      const {studentProfile,sessionVersion,...changes}=q.data;
      const row=find(q);
      if(sessionVersion)row.sessionVersion+=sessionVersion.increment;
      return Object.assign(row,changes);
    }
  };
  const server=createApp({user},{jwtSecret:secret,uploadsDir:dir}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const tokens=rows.map(r=>issueSession(r,secret));
  async function request(path,status,token,method='GET',body,headers={}) {
    const res=await fetch('http://127.0.0.1:'+server.address().port+path,{
      method,body,headers:{...headers,...(token&&{Authorization:'Bearer '+token})}
    });
    assert.equal(res.status,status,path);
    return res;
  }
  return {dir,rows,pass,tokens,request,user};
}

const raster=sharp({create:{width:12,height:10,channels:3,background:'navy'}});
const photo='/api/student/profile/photo',read='/api/profile-photos/1';
test('legacy photo, owner and admin reads, replacement, removal, no static access',async t=>{
  const {dir,rows,tokens:[owner,other,admin],request}=await fixture(t);
  const file=randomUUID()+'.png';
  const original=await raster.clone().png().toBuffer();
  await writeFile(join(dir,file),original);
  rows[0].avatar='/uploads/'+file;
  await request(rows[0].avatar,404);
  await request(read,401);
  await request(read,404,other);
  await request('/api/profile-photos/2',404,owner);
  for(const actor of [admin,owner]){
    const r=await request(read,200,actor);
    assert.equal(r.headers.get('cache-control'),'private, no-store');
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
    assert.equal(r.headers.get('content-type'),'image/webp');
    assert.equal((await sharp(await r.arrayBuffer()).metadata()).width,12);
  }
  let previous;
  for(const format of ['jpeg','png','webp']){
    const data=new FormData();
    const image=await raster.clone().toFormat(format).toBuffer();
    data.append('photo',new Blob([image,'trailing-test-content'],{type:'image/'+format}),'test.'+format);
    const r=await request(photo,200,owner,'POST',data);
    if(previous)await request('/api'+previous,404,owner);
    previous=(await r.json()).user.avatar;
    const display=await request('/api'+previous,200,owner);
    assert.ok(!Buffer.from(await display.arrayBuffer()).includes('trailing-test-content'));
    await request(rows[0].avatar,404);
  }
  await request(photo,403,admin,'DELETE');
  const detached=rows[0].avatar;
  await request(photo,200,owner,'DELETE');
  assert.equal(rows[0].avatar,null);
  await request(detached,404);
  await request('/api'+previous,401);
  for (const actor of [owner,other,admin]) await request('/api'+previous,404,actor);
  await request(read,404,owner);
});

test('invalid files, traversal, sizes, declared types and malformed multipart',async t=>{
  const {rows,tokens:[owner],request}=await fixture(t);
  const png=await raster.clone().png().toBuffer();
  for(const [bytes,name,type='image/png'] of [
    [png.subarray(0,16),'bad.png'],[png,'../bad.png'],[png,'bad.jpg','image/jpeg'],
    [Buffer.from('<svg/>'),'bad.png'],[Buffer.alloc(3145729),'bad.png'],[png,'bad.txt','text/plain']
  ]){
    const data=new FormData();
    data.append('photo',new Blob([bytes],{type}),name);
    await request(photo,400,owner,'POST',data);
  }
  await request(photo,400,owner,'POST','malformed',{'Content-Type':'multipart/form-data'});
  assert.equal(rows[0].avatar,null);
  rows[0].avatar='/uploads/../private.png';
  await request(read,404,owner);
  await request('/api/profile-photos/1%2F..%2Fprivate',422,owner);
});

test('email proof, collisions, privacy, rotated session and validation',async t=>{
  const {rows,pass,tokens:[owner,,admin],request}=await fixture(t);
  assert.ok(!('email' in jwt.decode(owner)));
  const me=await (await request('/api/auth/me',200,owner)).text();
  assert.doesNotMatch(me,/password|private-fixture|icNumber/i);
  const path='/api/student/profile',headers={'Content-Type':'application/json'};
  const body={name:'Synthetic Profile',phone:'0000000000',email:randomUUID()+'@example.invalid'};
  const adminPass=randomUUID();
  rows[2].password=await bcrypt.hash(adminPass,4);
  const adminSession=(await (await request('/api/auth/login',200,null,'POST',
    JSON.stringify({email:rows[2].email,password:adminPass}),headers)).json()).token;
  const put=(data,status)=>request(path,status,owner,'PUT',JSON.stringify(data),headers);
  const before=structuredClone(rows);
  const denied=await (await put(body,409)).json();
  assert.deepEqual(await (await put({...body,currentPassword:randomUUID()},409)).json(),denied);
  assert.deepEqual(await (await put({...body,email:rows[1].email,currentPassword:pass},409)).json(),denied);
  await request('/api/admin/students/1',401,admin,'PUT',JSON.stringify(body),headers);
  await request('/api/admin/students/1',409,adminSession,'PUT',JSON.stringify(body),headers);
  await request('/api/admin/students/1',409,adminSession,'PUT',JSON.stringify({...body,currentPassword:pass}),headers);
  await request(path,403,adminSession);
  for(const extra of [{role:'ADMIN'},{bio:'a'.repeat(1001)},{name:'a'.repeat(121)},{gender:'x'.repeat(21)}])
    await put({...body,email:rows[0].email,...extra},422);
  await request(path,400,owner,'PUT','{',headers);
  await put({...body,bio:'x'.repeat(1048576)},413);
  assert.deepEqual(rows,before);
  const result=await (await put({...body,currentPassword:pass},200)).json();
  assert.equal(result.user.email,body.email);
  assert.equal(rows[0].sessionVersion,1);
  assert.ok(await bcrypt.compare(pass,rows[0].password));
  await request(path,401,owner);
  await request(path,200,result.token);
  await request('/api/admin/students/1',200,adminSession,'PUT',JSON.stringify({email:before[0].email,currentPassword:adminPass}),headers);
  await request(path,401,result.token);
  await request(path,401,owner);
});

test('unexpected upstream errors and unknown field names do not echo private content',async t=>{
  const {request,user,tokens:[owner]}=await fixture(t);
  const rejected=await request('/api/student/profile',422,owner,'PUT',
    JSON.stringify({'private-marker':true}),{'Content-Type':'application/json'});
  assert.doesNotMatch(await rejected.text(),/private-marker/);
  for(const status of [400,500]){
    user.findUnique=async()=>{throw Object.assign(new Error('private-marker'),{status});};
    const response=await request('/api/auth/me',status,owner);
    assert.doesNotMatch(await response.text(),/private-marker|stack|findUnique/);
  }
});

test('identifier and collection bounds',()=>{
  for(const value of [true,[1],0,-1,2147483648,'1e3','0x10','1.2'])assert.equal(idSchema.safeParse(value).success,false);
  const field=adminSchemas.universities.shape.entryRequirements;
  const row={programmeCode:'TEST',verified:false,sourceUrl:'https://example.invalid',subjects:[{code:'TEST',minimumGrade:'B'}]};
  assert.ok(field.safeParse({programmes:[row]}).success);
  assert.equal(field.safeParse({programmes:[{...row,subjects:Array(101).fill(row.subjects[0])}]}).success,false);
});
