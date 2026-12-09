// Read-only audit of the exact Git index. Never prints matched secret values.
// This is a defence-in-depth check, not a substitute for human staging review.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
const git = args => execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024 });
const entries = git(['ls-files', '--stage', '-z']).toString().split('\0').filter(Boolean).map(row => {
  const match = row.match(/^\d+ ([a-f0-9]+) (\d)\t([\s\S]+)$/);
  if (!match || match[2] !== '0') throw Error('Resolve unmerged index entries before publication.');
  return { hash: match[1], path: match[3] };
});
const files = entries.map(e => e.path);
// Read exact staged blobs in one batch, including binary files. Avoid hundreds
// of subprocesses and never scan a different working-copy version by accident.
const batch = execFileSync('git', ['cat-file', '--batch'], { input: entries.map(e => e.hash).join('\n') + '\n', maxBuffer: 512 * 1024 * 1024 });
let cursor = 0;
let identities = [];
if (process.argv.includes('--local-identity-check')) {
  await import('dotenv/config');
  const { PrismaClient } = await import('@prisma/client');
  const db = new PrismaClient();
  try {
    const users = await db.user.findMany({ select: { name: true, email: true, phone: true, password: true, studentProfile: { select: { icNumber: true, studentId: true } } } });
    // A built-in role label is not a person's name. Still check that account's
    // email/phone/IDs/hash; never exempt a file just because it is a test.
    identities = users.flatMap(u => [/^(administrator|student|system admin)$/i.test(u.name) ? null : u.name,u.email,u.phone,u.password,u.studentProfile?.icNumber,u.studentProfile?.studentId]).filter(v => typeof v === 'string' && v.trim().length >= 6).map(v => v.toLowerCase());
  } catch { throw Error('Local identity check unavailable; no identity values were logged. Do not publish without resolving this check.'); }
  finally { await db.$disconnect(); }
}
const envValues = existsSync('.env') ? readFileSync('.env', 'utf8').split(/\r?\n/).flatMap(line => {
  const m = line.match(/^\s*([A-Z0-9_]*(?:SECRET|PASSWORD|TOKEN|API_KEY|DATABASE_URL)[A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
  if (!m) return [];
  const value = m[2].replace(/^['"]|['"]$/g, '');
  return value.length >= 12 && !/^(?:false|true|replace-|example)/i.test(value) ? [value] : [];
}) : [];
const findings = [], inventory = [];
for (const path of files) {
  const end = batch.indexOf(10, cursor), header = batch.subarray(cursor, end).toString().match(/^[a-f0-9]+ blob (\d+)$/);
  if (!header) throw Error('Unexpected Git batch response.');
  const start = end + 1, length = Number(header[1]);
  const bytes = batch.subarray(start, start + length), content = bytes.toString('utf8');
  cursor = start + length + 1;
  inventory.push({ path, bytes: bytes.length });
  const reasons = new Set();
  if (/(^|\/)\.env(?:\.|$)/.test(path) && path !== '.env.example') reasons.add('environment file');
  if (/(^|\/)(node_modules|vendor|\.venv|__pycache__|local-revisions|local_workspace|private_workspaces|backups|tmp|dist)(\/|$)/.test(path)) reasons.add('private/generated directory');
  if (/\.(?:sqlite3?|db|pem|key|pfx|p12|dump|bak)$/i.test(path)) reasons.add('private binary/key/database');
  if (/^docs\/.*\.(?:png|jpe?g|webp|pdf|html)$/i.test(path)) reasons.add('unreviewed local screenshot/report');
  if (bytes.length > 50 * 1024 * 1024) reasons.add('large file requires explicit review');
  if (envValues.some(value => bytes.includes(Buffer.from(value)))) reasons.add('literal local environment secret');
  const lower = identities.length ? content.toLowerCase() : '';
  if (identities.some(value => lower.includes(value))) reasons.add('local account identifier or password hash');
  if (/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/.test(content)) reasons.add('private key content');
  if (/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}|AKIA[A-Z0-9]{16}|sk-proj-[A-Za-z0-9_-]{40,})\b/.test(content)) reasons.add('credential token pattern');
  if (/\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}/.test(content)) reasons.add('stored password hash');
  if (/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/.test(content)) reasons.add('JWT token');
  if (/\b\d{6}-\d{2}-\d{4}\b/.test(content)) reasons.add('possible Malaysian identity number');
  if (/C:(?:\\\\|\\|\/)Users(?:\\\\|\\|\/)(?!user(?:\\\\|\\|\/)|Public(?:\\\\|\\|\/))[^\s"']+/i.test(content)) reasons.add('personal home-directory path');
  if (/\.json$/i.test(path)) {
    try {
      const inspect = value => {
        if (!value || typeof value !== 'object') return;
        for (const [key, v] of Object.entries(value)) {
          if (/^(actualResearcherRef|reviewerRef|reviewerId|researcherRef|researcherId|reviewedBy|adoptedBy)$/i.test(key) && v != null && v !== '') reasons.add('researcher identity');
          if (/^(password|passwordHash|icNumber|passportNumber)$/i.test(key) && v != null && v !== '') reasons.add('private account field');
          if (/^userId$/i.test(key) && typeof v === 'number' && !/^docs\/course-recommendation-phase1\/sample-preview\.mock\.json$/.test(path)) reasons.add('user-linked exported record');
          inspect(v);
        }
      };
      inspect(JSON.parse(content));
    } catch { reasons.add('unparseable JSON'); }
  }
  if (reasons.size) findings.push({ path, reasons: [...reasons] });
}
console.log(JSON.stringify({ files: files.length, totalBytes: inventory.reduce((s,f) => s + f.bytes,0), largest: inventory.sort((a,b) => b.bytes-a.bytes).slice(0,15), findings }, null, 2));
process.exitCode = findings.length ? 1 : 0;
