import { closeSync, constants, fsyncSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { consentRegistry } from './studentConsent.js';
import { z } from 'zod';

const invalid = () => { throw new Error('Invalid restricted AI demo configuration'); };
const integer = value => {
  if (!/^[1-9]\d{0,3}$/.test(value)) invalid();
  return Number(value);
};

// One service process, one persistent ledger outside releases. Each line is
// one non-refundable US cent reserved BEFORE dispatch, including timeouts.
function reservations(file, append) {
  const fd = openSync(file, (append ? constants.O_RDWR | constants.O_APPEND : constants.O_RDONLY)
    | (constants.O_NOFOLLOW ?? 0));
  try {
    const text = readFileSync(fd, 'utf8');
    const lines = text.split('\n');
    if (lines.shift() !== 'edupath-ai-cents-v1' || lines.pop() !== '') invalid();
    const rows = lines.map(line => {
      if (!/^\d{13} [1-9]\d{0,9}$/.test(line)) invalid();
      return line.split(' ').map(Number);
    });
    if (append) {
      const {entry,denied} = append(rows);
      if (denied) return denied;
      writeFileSync(fd, entry);
      fsyncSync(fd);
    }
  } finally {
    closeSync(fd);
  }
}


export function productionAccess(env) {
  const students=env.DEEPSEEK_STUDENT_ENABLED==='true';
  const demo=env.DEEPSEEK_DEMO_ENABLED==='true';
  if (!students && (env.NODE_ENV !== 'production' || !demo)) return null;
  if (students && demo) invalid();
  const database=students ? env.DEEPSEEK_STUDENT_DATABASE : 'edupath_fyp';
  if (students && (env.DEEPSEEK_SYNTHETIC_USER_IDS || env.DEEPSEEK_DEMO_ACCOUNTS || env.DEEPSEEK_ADULT_GRANTS ||
      env.EDUPATH_RAILWAY_DEMO==='true' || !database ||
      !/^[a-zA-Z0-9_]{1,64}$/.test(database))) invalid();
  const worker=env.EDUPATH_ROADMAP_WORKER==='true';
  const file = env.DEEPSEEK_DEMO_LEDGER;
  if (!file || !isAbsolute(file) || (!worker&&(!env.DEEPSEEK_API_KEY?.trim() ||
      env.DEEPSEEK_MODEL !== 'deepseek-flash' || env.DEEPSEEK_BASE_URL !== 'https://api.deepseek.com')) ||
      !URL.canParse(env.DATABASE_URL) || new URL(env.DATABASE_URL).pathname !== '/'+database) invalid();
  const accounts = new Map();
  for (const entry of students ? [] : (env.DEEPSEEK_DEMO_ACCOUNTS ?? '').split(',')) {
    const [id, uuid, ...extra] = entry.split(':');
    if (extra.length || !/^[1-9]\d{0,9}$/.test(id) || accounts.has(Number(id)) ||
        !z.uuidv4().safeParse(uuid).success) invalid();
    accounts.set(Number(id), uuid + '@example.invalid');
  }
  const perMinute = integer(students ? env.DEEPSEEK_STUDENT_PER_MINUTE ?? '2' : env.DEEPSEEK_DEMO_PER_MINUTE);
  const perStudent = integer(students ? env.DEEPSEEK_STUDENT_PER_DAY ?? '5' : env.DEEPSEEK_DEMO_PER_STUDENT);
  const cents = integer(students ? env.DEEPSEEK_STUDENT_BUDGET_CENTS ?? '200' : env.DEEPSEEK_DEMO_BUDGET_CENTS);
  try { reservations(file); } catch { invalid(); }
  // Count worker jobs separately; never charge the cloud spending ledger.
  const quota=worker?file+'.worker':file;
  if(worker){
    try{writeFileSync(quota,'edupath-ai-cents-v1\n',{mode:0o600,flag:'wx'});}
    catch(error){if(error.code!=='EEXIST')invalid();}
    reservations(quota);
  }
  return {
    students,database,consent:students?consentRegistry(env):null,
    concurrency:integer(env.DEEPSEEK_MAX_CONCURRENT ?? '3'),
    cacheMs:integer(env.DEEPSEEK_CACHE_MINUTES ?? (students?'1440':'15'))*60000,
    allows(user) {
      return user.role === 'STUDENT' && user.status === 'ACTIVE' &&
        (students ? !!this.consent.active(user) : accounts.has(user.id) && accounts.get(user.id) === user.email);
    },
    reserve(id) {
      // No await between check and durable append. Single instance only.
      let code;
      try {
        code = reservations(quota, rows => {
          const now = Date.now();
          const mine = rows.filter(([at, owner]) => owner === id && (!students || at > now - 86400000));
          if ((!worker&&rows.length >= cents) || mine.length >= perStudent) return {denied:'AI_BUDGET'};
          if (mine.filter(([at]) => at > now - 60000).length >= perMinute) return {denied:'AI_LIMIT'};
          return {entry:now + ' ' + id + '\n'};
        });
      } catch {
        code = 'AI_CONFIG';
      }
      if (code) throw Object.assign(new Error('Recommendation unavailable.'), {code,status:code==='AI_CONFIG'?503:429});
    }
  };
}
