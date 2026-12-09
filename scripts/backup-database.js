// Local-only full SQL backup, never served from the web root. No secrets printed.
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
const url=new URL(process.env.DATABASE_URL);
if(url.protocol!=='mysql:')throw Error('Expected MySQL DATABASE_URL.');
const binary=process.env.MYSQLDUMP_PATH||'C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin/mysqldump.exe';
const folder=path.join(process.env.LOCALAPPDATA,'EduPath','backups');await fs.mkdir(folder,{recursive:true});
const filename=path.join(folder,'edupath-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sql');
const args=['--single-transaction','--quick','--routines','--events','--triggers','--hex-blob','--no-tablespaces','--set-gtid-purged=OFF',
 '--host='+url.hostname,'--port='+(url.port||3306),'--user='+decodeURIComponent(url.username),'--result-file='+filename,decodeURIComponent(url.pathname.slice(1))];
await new Promise((resolve,reject)=>{
 const child=spawn(binary,args,{windowsHide:true,env:{...process.env,MYSQL_PWD:decodeURIComponent(url.password)},stdio:['ignore','ignore','pipe']});
 // Do not print raw tool output: it could include connection details.
 child.stderr.resume();child.on('error',()=>reject(Error('mysqldump could not start. Check MYSQLDUMP_PATH.')));
 child.on('exit',code=>code===0?resolve():reject(Error('mysqldump failed (exit '+code+'). No catalogue changes may be applied.')));
});
const bytes=await fs.readFile(filename);if(bytes.length<100||!bytes.toString('utf8').includes('Dump completed'))throw Error('Backup completion marker absent.');
const receipt={createdAt:new Date().toISOString(),path:filename,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),method:'mysqldump --single-transaction',restoreTested:false};
await fs.writeFile(filename+'.receipt.json',JSON.stringify(receipt,null,2),{flag:'wx'});console.log(JSON.stringify(receipt,null,2));
