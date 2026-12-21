export const categories=['ACADEMIC','ROADMAP','REQUIREMENTS','PREPARATION','CAREER','OTHER'];
export const reminderZone='Asia/Kuala_Lumpur';
const format=new Intl.DateTimeFormat('sv-SE',{
  timeZone:reminderZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});

export function localMinute(date){
  return format.format(new Date(date));
}

export function reminderGroup(reminder,now){
  if(reminder.completedAt)return 'completed';
  if(!reminder.enabled)return 'disabled';
  if(new Date(reminder.dueAt)<now)return 'overdue';
  return localMinute(reminder.dueAt).slice(0,10)===localMinute(now).slice(0,10)?'today':'upcoming';
}

// Use the API's clock, not the browser clock. Read pending tasks stay active.
export function notificationGroup(reminder,now){
  if(!reminder.notification)return null;
  if(reminder.completedAt)return 'history';
  if(reminder.enabled&&new Date(reminder.dueAt)<=now)return 'active';
  return null;
}
