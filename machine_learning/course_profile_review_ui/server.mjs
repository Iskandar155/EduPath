// Separate loopback-only HTTP server. Never mounted in the EduPath application.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createReviewService,ReviewError} from './service.mjs';
export async function startReviewServer({source=fileURLToPath(new URL('../course_profile_pilot_v1/business-v1',import.meta.url)),
 storage=fileURLToPath(new URL('./local-revisions',import.meta.url)),suggestionsFile,port=4182}={}){
 const service=await createReviewService({source,storage,suggestionsFile});
 const token=randomBytes(32).toString('hex');let origin;
 const staticFiles=new Map([['/',['index.html','text/html; charset=utf-8']],['/app.js',['app.js','text/javascript; charset=utf-8']],['/styles.css',['styles.css','text/css; charset=utf-8']]]);
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  try{
   if(req.headers.host!==new URL(origin).host)throw new ReviewError('Use the exact loopback URL printed by this server.',403);
   if(req.headers.origin&&req.headers.origin!==origin)throw new ReviewError('Cross-origin access is not allowed.',403);
   if(req.headers['sec-fetch-site']==='cross-site')throw new ReviewError('Cross-site access is not allowed.',403);
   const url=new URL(req.url,origin);
   if(req.method==='GET'&&staticFiles.has(url.pathname)){
    const [name,type]=staticFiles.get(url.pathname),content=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'Content-Type':type});res.end(content);return;
   }
   if(req.method==='GET'&&url.pathname==='/api/state'){json(200,{...service.state(),token});return;}
   if(req.method==='GET'&&url.pathname==='/api/rubric'){
    json(200,{text:await readFile(new URL('../course_profile_pilot_v1/RUBRIC.txt',import.meta.url),'utf8')});return;
   }
   if(req.method==='POST'&&url.pathname.startsWith('/api/')){
    if(req.headers.origin!==origin||req.headers['x-review-token']!==token)throw new ReviewError('Local request token and same-origin browser request required.',403);
    if(req.headers['content-type']!=='application/json')throw new ReviewError('Expected JSON.',415);
    if(Number(req.headers['content-length'])>200000)throw new ReviewError('Request too large.',413);
    const chunks=[];let bytes=0;
    for await(const chunk of req){bytes+=chunk.length;if(bytes>200000)throw new ReviewError('Request too large.',413);chunks.push(chunk);}
    let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new ReviewError('Invalid JSON.',400);}
    if(!body||typeof body!=='object'||Array.isArray(body))throw new ReviewError('Expected request object.',400);
    const next=await service.action(url.pathname.slice(5),body);json(200,{...next,token});return;
   }
   throw new ReviewError('Not found.',404);
  }catch(e){json(e.status||422,{error:e.message});}
 });
 await new Promise((ok,no)=>{server.once('error',no);server.listen(port,'127.0.0.1',()=>{server.off('error',no);ok();});});
 origin=`http://127.0.0.1:${server.address().port}`;
 return {server,origin,service,close:()=>new Promise((ok,no)=>{server.close(e=>e?no(e):ok());server.closeIdleConnections();})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const options={},args=process.argv.slice(2);
 try{
  for(let i=0;i<args.length;i+=2){const name=args[i],value=args[i+1];if(!value||!['--source','--storage','--port','--suggestions'].includes(name))throw Error('Use --source DIR --storage DIR --port NUMBER --suggestions FILE (optional)');options[name==='--suggestions'?'suggestionsFile':name.slice(2)]=name==='--port'?Number(value):resolve(value);}
  if(options.port!==undefined&&(!Number.isInteger(options.port)||options.port<1||options.port>65535))throw Error('Invalid port');
  const app=await startReviewServer(options);
  console.log(`Local EduPath researcher review: ${app.origin}\nResearch only; no MySQL, training or normal student access.\nSource is read-only. Every submitted change writes a new local checkpoint.\nResume from the checkpoint path shown in the UI with --source. Press Ctrl+C to stop.`);
 }catch(e){console.error(e.message);process.exitCode=1;}
}
