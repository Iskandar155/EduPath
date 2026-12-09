import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {reportDate,reportT} from '../shared/reports.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const safe=value=>String(value??'').replace(/[–—−]/g,'-');
export function reportCsv(model){
 const t=(bm,en)=>reportT(model.language,bm,en),rows=[[t('Bahagian','Section'),t('Baris','Row'),t('Lajur','Column'),t('Nilai','Value')]];
 for(const [key,value] of [['Title',model.title],['Generated',reportDate(model.generatedAt,model.language)],['Data as of',reportDate(model.dataAsOf,model.language)],...model.scope.map((s,i)=>['Scope '+(i+1),s])])rows.push(['Report','',key,value]);
 for(const metric of model.metrics)rows.push(['Summary','',metric.label,metric.value]);
 for(const s of model.sections)s.rows.forEach((row,i)=>row.forEach((v,c)=>rows.push([s.title,i+1,s.columns[c],v])));
 model.findings.forEach((s,i)=>rows.push(['Findings',i+1,'',s]));
 const cell=value=>{let s=String(value??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
}
export function reportPdf(model){return new Promise((resolve,reject)=>{
 const doc=new PDFDocument({size:'A4',margins:{top:44,bottom:48,left:44,right:44},bufferPages:true,info:{Title:model.title,Author:'EduPath',Subject:'Educational management report'}}),chunks=[];
 doc.on('data',c=>chunks.push(c));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
 try{
  const font=process.env.EDUPATH_REPORT_FONT||'C:/Windows/Fonts/arial.ttf',bold=process.env.EDUPATH_REPORT_BOLD_FONT||'C:/Windows/Fonts/arialbd.ttf';
  doc.registerFont('Body',fs.existsSync(font)?font:'Helvetica');doc.registerFont('Heading',fs.existsSync(bold)?bold:'Helvetica-Bold');
  const t=(bm,en)=>reportT(model.language,bm,en),left=44,width=doc.page.width-88,bottom=doc.page.height-58;let y=44;
  const page=()=>{doc.addPage();y=44;doc.font('Heading').fontSize(9).fillColor('#005181').text('EduPath | '+safe(model.title),left,y,{width,lineGap:2});y=doc.y+16;};
  const ensure=h=>{if(y+h>bottom)page();};
  const text=(value,size=9,bold=false,color='#334155')=>{doc.font(bold?'Heading':'Body').fontSize(size);const str=safe(value),h=doc.heightOfString(str,{width,lineGap:2});ensure(h+6);doc.fillColor(color).text(str,left,y,{width,lineGap:2});y=doc.y+6;};
  const logo=path.join(root,'public/images/edupath-logo.jpg');if(fs.existsSync(logo))doc.image(logo,left,y,{fit:[130,72]});y+=82;
  text(model.title,20,true,'#102442');text(model.description,10);text(t('Dijana','Generated')+': '+reportDate(model.generatedAt,model.language)+' | '+t('Oleh','By')+': '+model.generatedBy,8);
  text(t('Data pada','Data as of')+': '+reportDate(model.dataAsOf,model.language),8);model.scope.forEach(s=>text(s,8));y+=8;
  for(let i=0;i<model.metrics.length;i+=2){ensure(74);for(let j=0;j<2&&i+j<model.metrics.length;j++){const m=model.metrics[i+j],x=left+j*(width/2+5),w=width/2-5;doc.roundedRect(x,y,w,65,6).fillAndStroke('#f8fafc','#e2e8f0');doc.font('Body').fontSize(8).fillColor('#475569').text(safe(m.label),x+10,y+9,{width:w-20});doc.font('Heading').fontSize(20).fillColor('#005181').text(String(m.value),x+10,y+32,{width:w-20});}y+=76;}
  function wrap(value,w){doc.font('Body').fontSize(8);const lines=[];for(const paragraph of safe(value).split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(doc.widthOfString((line?line+' ':'')+word)<=w){line+=(line?' ':'')+word;continue;}if(line)lines.push(line);line='';for(const ch of word){if(doc.widthOfString(line+ch)>w){lines.push(line);line='';}line+=ch;}}lines.push(line);}return lines;}
  for(const section of model.sections){ensure(85);y+=7;text(section.title,12,true,'#102442');if(section.note)text(section.note,8);
   if(!section.rows.length){text(t('Tiada rekod untuk skop ini.','No records for this scope.'),9);continue;}
   if(section.chart){const shown=section.rows.slice(0,8),max=Math.max(...shown.map(r=>Number(r[1])),1);text(t('Carta: sehingga 8 kumpulan terbesar; semua kumpulan dalam jadual.','Chart: up to 8 largest groups; all groups appear in the table.'),8);for(const [label,value] of shown){const lines=wrap(label,245);const h=Math.max(20,lines.length*10+4);ensure(h);doc.font('Body').fontSize(8).fillColor('#334155').text(safe(label),left,y,{width:245});doc.rect(left+255,y+3,Math.max(1,Number(value)/max*(width-300)),8).fill('#168a7a');doc.fillColor('#334155').text(String(value),left+width-35,y,{width:35,align:'right'});y+=h;}y+=8;}
   const cols=section.columns.length,pad=6,lineH=10,weights=section.id==='programmes'?[.13,.43,.11,.18,.15]:Array(cols).fill(1/cols),widths=weights.map(w=>w*width),xs=widths.map((_,c)=>left+widths.slice(0,c).reduce((a,b)=>a+b,0));
   const header=()=>{const cells=section.columns.map((c,i)=>wrap(c,widths[i]-pad*2-3)),h=Math.max(...cells.map(c=>c.length))*lineH+12;ensure(h+24);doc.rect(left,y,width,h).fill('#eaf3fa');cells.forEach((ls,c)=>ls.forEach((s,i)=>doc.font('Heading').fontSize(8).fillColor('#102442').text(s,xs[c]+pad,y+6+i*lineH,{width:widths[c]-pad*2,lineBreak:false})));y+=h;};
   header();
   for(const row of section.rows){const cells=row.map((v,c)=>wrap(v,widths[c]-pad*2));let offset=0,total=Math.max(...cells.map(c=>c.length),1);
    // Keep ordinary rows intact; only a single row taller than a page is split.
    if(y+total*lineH+12>bottom&&total*lineH+12<=bottom-110){page();text(section.title+' '+t('(sambungan)','(continued)'),11,true);header();}
    while(offset<total){if(bottom-y<24){page();text(section.title+' '+t('(sambungan)','(continued)'),11,true);header();}
     const take=Math.min(total-offset,Math.floor((bottom-y-12)/lineH)),h=take*lineH+12;
     doc.rect(left,y,width,h).fill('#ffffff');cells.forEach((ls,c)=>ls.slice(offset,offset+take).forEach((s,i)=>doc.font('Body').fontSize(8).fillColor('#334155').text(s,xs[c]+pad,y+6+i*lineH,{width:widths[c]-pad*2,lineBreak:false})));
     doc.moveTo(left,y+h).lineTo(left+width,y+h).strokeColor('#e2e8f0').stroke();y+=h;offset+=take;
    }
   }y+=14;
  }
  ensure(65);text(t('Penemuan utama','Key findings'),12,true);model.findings.forEach(s=>text('- '+s));
  const range=doc.bufferedPageRange();for(let i=0;i<range.count;i++){doc.switchToPage(i);const bottomMargin=doc.page.margins.bottom;doc.page.margins.bottom=0;doc.font('Body').fontSize(7).fillColor('#64748b').text(safe(model.footer),44,doc.page.height-37,{width:width-65,lineBreak:false});doc.text(`${i+1} / ${range.count}`,doc.page.width-95,doc.page.height-37,{width:51,align:'right',lineBreak:false});doc.page.margins.bottom=bottomMargin;}
  doc.end();
 }catch(e){doc.destroy();reject(e);}
});}
