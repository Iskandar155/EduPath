import {z} from 'zod';
import {categories,localMinute} from '../shared/reminders.js';

const id=z.coerce.number().int().positive().max(2147483647);
const fields=z.object({
  title:z.string().trim().min(1).max(120),description:z.string().trim().min(1).max(1000),
  category:z.enum(categories),enabled:z.boolean(),
  date:z.string().date().regex(/^20\d{2}-/),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
}).strict();
function schedule({date,time,...fields},ctx){
  const dueAt=new Date(date+'T'+time+':00+08:00');
  if(!Number.isFinite(+dueAt)||localMinute(dueAt)!==date+' '+time){
    ctx.addIssue({code:'custom',message:'Invalid Malaysian date or time.'});
    return z.NEVER;
  }
  return {...fields,dueAt};
}
export const reminderInput=fields.transform(schedule);
const createInput=fields.extend({templateKey:z.enum(categories.filter(k=>k!=='OTHER')).optional()}).transform(schedule);

const summary={id:true,title:true,description:true,category:true,systemKey:true,templateKey:true};
function present({systemKey,...row}){
  return {...row,systemType:systemKey?.split(':')[0]??null};
}

// Filter before the recent limit. Read status affects the badge, not actionability.
function activeNotifications(userId,now){
  return {reminder:{userId,enabled:true,completedAt:null,dueAt:{lte:now}}};
}

const preferences=state=>({
  reminders:state?.preferences?.reminders!==false,
  popups:state?.preferences?.popups!==false
});
const preferencePatch=z.object({reminders:z.boolean().optional(),popups:z.boolean().optional()})
  .strict().refine(data=>Object.keys(data).length>0);

// Serialize with system reminder evaluation and delivery for the same student.
async function lockOwner(tx,userId){
  await tx.$queryRaw`SELECT id FROM User WHERE id=${userId} FOR UPDATE`;
  return tx.user.findUniqueOrThrow({where:{id:userId},select:{reminderState:true,updatedAt:true}});
}

// Claim and insert in one transaction. Deleting the inbox item never
// clears the claim. A concurrent edit must still match the same dueAt.
export async function processDue(db,now=new Date(),userId){
  const where={enabled:true,completedAt:null,notifiedAt:null,dueAt:{lte:now},
    user:{role:'STUDENT',status:'ACTIVE'},...(userId?{userId}:{})};
  let sent=0,after=0;
  for(;;){
    // Paused rows stay unclaimed. Advance past them so they cannot block other users.
    const rows=await db.reminder.findMany({where:{...where,id:{gt:after}},
      select:{id:true,dueAt:true,userId:true,user:{select:{reminderState:true}}},
      orderBy:{id:'asc'},take:100});
    for(const {user,...row} of rows){
      after=row.id;
      if(!preferences(user.reminderState).reminders)continue;
      sent+=await db.$transaction(async tx=>{
        // Never wait behind a long save. An unclaimed task stays due for
        // the next worker tick or refresh; preferences still require the lock.
        const [owner]=await tx.$queryRaw`SELECT id FROM User WHERE id=${row.userId} FOR UPDATE SKIP LOCKED`;
        if(!owner)return 0;
        const current=await tx.user.findUniqueOrThrow({where:{id:row.userId},select:{reminderState:true}});
        if(!preferences(current.reminderState).reminders)return 0;
        const {count}=await tx.reminder.updateMany({where:{...where,...row},data:{notifiedAt:now}});
        if(count)await tx.reminderNotification.create({data:{reminderId:row.id,createdAt:now}});
        return count;
      });
    }
    if(rows.length<100)return sent;
  }
}

export function startReminderWorker(db){
  let running=false;
  async function tick(){
    if(running)return;
    running=true;
    try{await processDue(db);}
    catch(error){console.error('Reminder processing failed; will retry:',error.code||error.name);}
    finally{running=false;}
  }
  void tick();
  const timer=setInterval(tick,30000);
  timer.unref();
  return ()=>clearInterval(timer);
}

function notFound(){
  throw Object.assign(new Error('Record not found.'),{status:404});
}

export function registerReminders(app,db,authenticate,allow,asyncRoute,sync){
  const base='/api/student/reminders';
  function route(method,path,fn){
    app[method](base+path,authenticate,allow('STUDENT'),asyncRoute(async(req,res)=>{
      res.set('Cache-Control','no-store');
      const result=await fn(req.user.id,req);
      if(result===undefined)return res.sendStatus(204);
      res.json(result);
    }));
  }

  const readPreferences=async userId=>preferences((await db.user.findUniqueOrThrow({
    where:{id:userId},select:{reminderState:true}
  })).reminderState);
  route('get','/preferences',readPreferences);
  route('patch','/preferences',async(userId,req)=>{
    const changes=preferencePatch.parse(req.body);
    return db.$transaction(async tx=>{
      const {reminderState,updatedAt}=await lockOwner(tx,userId);
      const next={...preferences(reminderState),...changes};
      await tx.user.update({where:{id:userId},data:{updatedAt,reminderState:{...reminderState,preferences:next}}});
      return next;
    });
  });
  route('get','',async userId=>{
    await sync(userId,undefined,{poll:true});
    const now=new Date();
    await processDue(db,now,userId);
    const reminders=await db.reminder.findMany({where:{userId},orderBy:[{dueAt:'asc'},{id:'asc'}],
      select:{...summary,dueAt:true,completedAt:true,enabled:true,
        notification:{select:{id:true,createdAt:true,readAt:true}}}});
    return {now,reminders:reminders.map(present)};
  });

  route('get','/unread',async userId=>{
    await sync(userId,undefined,{poll:true});
    const now=new Date();
    await processDue(db,now,userId);
    const where=activeNotifications(userId,now);
    const [count,recent]=await db.$transaction([
      db.reminderNotification.count({where:{...where,readAt:null}}),
      db.reminderNotification.findMany({where,orderBy:{id:'desc'},take:20,
        select:{id:true,createdAt:true,readAt:true,reminder:{select:summary}}})
    ]);
    return {count,recent:recent.map(n=>({...n,reminder:present(n.reminder)})),popups:(await readPreferences(userId)).popups};
  });

  route('post','',async(userId,req)=>db.reminder.create({
    data:{userId,...createInput.parse(req.body)},select:{id:true}
  }));

  const action=z.discriminatedUnion('action',[
    z.object({action:z.literal('complete')}).strict(),
    z.object({action:z.literal('enable'),enabled:z.boolean()}).strict(),
    z.object({action:z.literal('snooze'),minutes:z.literal(15)}).strict()
  ]);
  function change(userId,req){
    const key={id:id.parse(req.params.id),userId};
    const edit=req.method==='PUT'?reminderInput.parse(req.body):null;
    const command=edit?null:action.parse(req.body);
    return db.$transaction(async tx=>{
      const row=await tx.reminder.findFirst({where:key});
      if(!row)notFound();
      if(row.systemKey&&(edit||command.action==='enable'))
        throw Object.assign(new Error('System reminder settings cannot be edited.'),{status:403});
      if(row.completedAt)throw Object.assign(new Error('Reminder already completed.'),{status:409});
      const now=new Date();
      let data=edit;
      if(command?.action==='complete')data={completedAt:now};
      if(command?.action==='enable')data={enabled:command.enabled};
      if(command?.action==='snooze'){
        if(!row.enabled||row.dueAt>now)throw Object.assign(new Error('Only due reminders can be snoozed.'),{status:409});
        data={dueAt:new Date(Math.ceil(+now/60000)*60000+15*60000)};
      }
      const rescheduled=data.dueAt&&+data.dueAt!==+row.dueAt;
      if(rescheduled)data.notifiedAt=null;
      const {count}=await tx.reminder.updateMany({
        where:{...key,dueAt:row.dueAt,enabled:row.enabled,completedAt:null},data
      });
      if(!count)throw Object.assign(new Error('Reminder changed. Refresh and retry.'),{status:409});
      const where={reminderId:row.id};
      if(rescheduled)await tx.reminderNotification.deleteMany({where});
      else if(data.completedAt||data.enabled===false)
        await tx.reminderNotification.updateMany({where:{...where,readAt:null},data:{readAt:now}});
    });
  }
  route('put','/:id',change);
  route('patch','/:id',change);
  route('delete','/:id',async(userId,req)=>{
    if(!(await db.reminder.deleteMany({where:{id:id.parse(req.params.id),userId,systemKey:null}})).count)notFound();
  });

  route('patch','/notifications/read-all',async userId=>{
    const now=new Date();
    await db.reminderNotification.updateMany({where:{...activeNotifications(userId,now),readAt:null},data:{readAt:now}});
  });
  route('patch','/notifications/:id/read',async(userId,req)=>{
    const where={id:id.parse(req.params.id),reminder:{userId}};
    if(!(await db.reminderNotification.updateMany({where,data:{readAt:new Date()}})).count)notFound();
  });
  route('delete','/notifications/:id',async(userId,req)=>{
    const where={id:id.parse(req.params.id),reminder:{userId}};
    if(!(await db.reminderNotification.deleteMany({where})).count)notFound();
  });
}
