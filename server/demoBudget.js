import { closeSync, constants, fsyncSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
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

export function productionDemo(env) {
  if (env.NODE_ENV !== 'production' || env.DEEPSEEK_DEMO_ENABLED !== 'true') return null;
  const file = env.DEEPSEEK_DEMO_LEDGER;
  if (!file || !isAbsolute(file) || !env.DEEPSEEK_API_KEY?.trim() ||
      env.DEEPSEEK_MODEL !== 'deepseek-flash' || env.DEEPSEEK_BASE_URL !== 'https://api.deepseek.com' ||
      !URL.canParse(env.DATABASE_URL) || new URL(env.DATABASE_URL).pathname !== '/edupath_fyp') invalid();
  const accounts = new Map();
  for (const entry of (env.DEEPSEEK_DEMO_ACCOUNTS ?? '').split(',')) {
    const [id, uuid, ...extra] = entry.split(':');
    if (extra.length || !/^[1-9]\d{0,9}$/.test(id) || accounts.has(Number(id)) ||
        !z.uuidv4().safeParse(uuid).success) invalid();
    accounts.set(Number(id), uuid + '@example.invalid');
  }
  const perMinute = integer(env.DEEPSEEK_DEMO_PER_MINUTE);
  const perStudent = integer(env.DEEPSEEK_DEMO_PER_STUDENT);
  const cents = integer(env.DEEPSEEK_DEMO_BUDGET_CENTS);
  try { reservations(file); } catch { invalid(); }
  return {
    allows(user) {
      return user.role === 'STUDENT' && user.status === 'ACTIVE' &&
        accounts.has(user.id) && accounts.get(user.id) === user.email;
    },
    reserve(id) {
      // No await between check and durable append. Single instance only.
      let code;
      try {
        code = reservations(file, rows => {
          const now = Date.now();
          const mine = rows.filter(([, owner]) => owner === id);
          if (rows.length >= cents || mine.length >= perStudent) return {denied:'AI_BUDGET'};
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
