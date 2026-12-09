import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {REPORT_TYPES,reportType,reportFilters} from '../shared/reports.js';
import {readReportData,buildReportModel} from './reportData.js';
import {reportPdf,reportCsv} from './reportExport.js';
import {idSchema} from './validation.js';
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v;},'Invalid calendar date');
export const reportQuery=z.object({language:z.enum(['bm','en']).default('en'),from:day.optional(),to:day.optional(),status:z.enum(['ACTIVE','INACTIVE']).optional(),university:z.enum(['UiTM','UPSI','UTHM','UTM']).optional(),previewKey:z.string().uuid().optional()}).strict().refine(v=>!v.from||!v.to||v.from<=v.to,'Start date must be on or before end date');
const selection={id:true,name:true,category:true,description:true,status:true,createdAt:true,user:{select:{name:true}}};
const fail=(message,status)=>Object.assign(new Error(message),{status});
export function registerReportRoutes(app,db,authenticate,allow,asyncRoute){
 const guard=[authenticate,allow('ADMIN')],cache=new Map(),ttl=15*60*1000;
 const prune=()=>{for(const [k,v] of cache)if(v.expires<Date.now())cache.delete(k);while(cache.size>=40)cache.delete(cache.keys().next().value);};
 const get=async req=>{const report=await db.report.findUnique({where:{id:idSchema.parse(req.params.id)},select:selection});if(!report)throw fail('Report not found.',404);return report;};
 async function model(req,report){const q=reportQuery.parse(req.query),allowed=reportFilters(reportType(report).id);if((q.from||q.to)&&!allowed.date||q.status&&!allowed.status||q.university&&!allowed.university)throw fail('These filters do not apply to this report type.',422);
  if(q.previewKey){const saved=cache.get(q.previewKey);if(!saved||saved.expires<Date.now())throw fail('Preview expired. Reopen the report before exporting.',410);if(saved.actor!==req.user.id||saved.reportId!==report.id)throw fail('This preview is not available to this account.',403);const {previewKey,...filters}=q;if(JSON.stringify(filters)!==JSON.stringify(saved.model.filters))throw fail('Report filters changed. Refresh the preview before exporting.',409);return saved.model;}
  const data=await db.$transaction(tx=>readReportData(tx,reportType(report).id,q),{isolationLevel:'RepeatableRead',timeout:60000});return buildReportModel(report,q,data);
 }
 app.get('/api/admin/reports',...guard,asyncRoute(async(_req,res)=>res.json({reports:await db.report.findMany({select:selection,orderBy:[{createdAt:'desc'},{id:'desc'}]})})));
 app.post('/api/admin/reports/generate',...guard,asyncRoute(async(req,res)=>{const data=z.object({category:z.enum(REPORT_TYPES.map(r=>r.category)),name:z.string().trim().min(3).max(160),description:z.string().trim().min(5).max(2000)}).strict().parse(req.body);const report=await db.report.create({data:{...data,generatedBy:req.user.id},select:selection});res.status(201).json({report});}));
 app.get('/api/admin/reports/:id/preview',...guard,asyncRoute(async(req,res)=>{const report=await get(req),preview=await model(req,report);prune();const key=randomUUID();cache.set(key,{actor:req.user.id,reportId:report.id,model:preview,expires:Date.now()+ttl});res.setHeader('Cache-Control','no-store');res.json({report,preview,previewKey:key});}));
 app.get('/api/admin/reports/:id/download',...guard,asyncRoute(async(req,res)=>{const report=await get(req),preview=await model(req,report),bytes=await reportPdf(preview);res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="edupath-report-${report.id}.pdf"`);res.send(bytes);}));
 app.get('/api/admin/reports/:id/csv',...guard,asyncRoute(async(req,res)=>{const report=await get(req),preview=await model(req,report);res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="edupath-report-${report.id}.csv"`);res.send(reportCsv(preview));}));
 app.delete('/api/admin/reports/:id',...guard,asyncRoute(async(req,res)=>{const id=idSchema.parse(req.params.id);await db.report.delete({where:{id}});for(const [key,v] of cache)if(v.reportId===id)cache.delete(key);res.status(204).end();}));
}
