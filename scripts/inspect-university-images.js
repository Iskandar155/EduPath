import * as cheerio from 'cheerio';
await Promise.all(process.argv.slice(2).map(async url=>{
  try {
    const r=await fetch(url,{signal:AbortSignal.timeout(20000)}),s=await r.text(),$=cheerio.load(s);
    const short=v=>(v||'').length<300&&!v?.startsWith('data:');
    console.log(JSON.stringify({url,status:r.status,images:$('img').map((i,e)=>({src:$(e).attr('data-src')||$(e).attr('src'),alt:$(e).attr('alt')})).get().filter(e=>short(e.src)),
      imageUrls:[...new Set([...s.matchAll(/(?:https?:[^\s"'<>]+|\/[a-zA-Z][^\s"'<>]*)\.(?:jpg|png|webp)/g)].map(m=>m[0]).filter(short))].slice(0,65),
      links:$('a').map((i,e)=>({href:$(e).attr('href'),text:$(e).text().trim().slice(0,90)})).get().filter(e=>short(e.href)&&/logo|campus|kampus/i.test(e.text)).slice(-20)}));
  } catch(e) { console.log(JSON.stringify({url,error:e.message})); }
}));
