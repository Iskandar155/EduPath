import { createHash, createHmac, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import jwt from 'jsonwebtoken';

// Bind a signed session to this specific salted credential, without exposing it.
export function credentialTag(user, secret) {
  if (!user.password) throw new Error('Missing session credential.');
  return createHmac('sha256', secret).update('edupath:session:v2:' + JSON.stringify([user.id,user.email,user.password])).digest('base64url');
}

export function issueSession(user, secret) {
  const { sessionVersion } = user;
  if (!Number.isSafeInteger(sessionVersion) || sessionVersion < 0) throw Error('Missing session version.');
  return jwt.sign({ sub: user.id, role: user.role, sessionVersion, pwd: credentialTag(user, secret) },
    secret, { algorithm: 'HS256', expiresIn: '8h', jwtid: randomUUID() });
}

export function sessionDigest(jti) {
  return createHash('sha256').update(jti).digest('hex');
}

// Retain an extra day for clock skew. JWT expiry is mandatory and verified
// independently of this table before any protected request is authorized.
export function pruneRevocations(db) {
  return db.revokedSession.deleteMany({where:{expiresAt:{lt:new Date(Date.now()-86400000)}}});
}

function setting(name, fallback, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) throw new Error('Invalid ' + name);
  return value;
}

function network(ip) {
  if (isIP(ip) !== 6) return ip;
  const canonical = new URL('http://[' + ip + ']').hostname.slice(1, -1);
  if (canonical.startsWith('::ffff:')) {
    const [a,b] = canonical.slice(7).split(':').map(n => parseInt(n,16));
    return [a >> 8,a & 255,b >> 8,b & 255].join('.');
  }
  const [left,right] = canonical.split('::');
  const parts = left ? left.split(':') : [];
  const tail = right ? right.split(':') : [];
  return [...parts, ...Array(8-parts.length-tail.length).fill('0'), ...tail].slice(0,4).join(':');
}

export function authLimits(app, secret, now = Date.now) {
  const windowMs = setting('AUTH_RATE_WINDOW_SECONDS', 900, 86400) * 1000;
  const buckets = new Map();
  let sweep = 0;
  const prune = (entries, time) => {
    while (entries.length && entries[0].until <= time) entries.shift();
  };
  function limit(action, perAccount, perNetwork) {
    const accountMax = setting('AUTH_' + action + '_ACCOUNT_LIMIT', perAccount, 10000);
    const ipMax = setting('AUTH_' + action + '_IP_LIMIT', perNetwork, 10000);
    return (req, res, next) => {
      const time = now();
      if (time >= sweep) {
        for (const [key, entries] of buckets) {
          prune(entries, time);
          if (!entries.length) buckets.delete(key);
        }
        sweep = time + Math.min(windowMs, 30000);
      }
      const reject = until => {
        const retryAfter = Math.max(1, Math.ceil((until - time) / 1000));
        res.set('Retry-After', String(retryAfter)).status(429).json({
          code: 'AUTH_RATE_LIMITED', retryAfter, message: 'Too many attempts. Please try again later.'
        });
      };
      const keys = [[action + ':ip:' + network(req.ip), ipMax]];
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const identity = req.user ? String(req.user.id) : email.length <= 191 && email;
      if (identity) keys.push([action + ':account:' + createHmac('sha256',secret).update(identity).digest('hex'), accountMax]);
      const ticket = { until: time + windowMs };
      const reserved = [];
      for (const [key, max] of keys) {
        const entries = buckets.get(key) || [];
        prune(entries,time);
        if (entries.length >= max) return reject(entries[0].until);
        reserved.push([key,entries]);
      }
      if (buckets.size + reserved.filter(([k]) => !buckets.has(k)).length > 30000) return reject(sweep);
      // Reserve before async lookup/bcrypt so parallel requests cannot overrun a limit.
      for (const [key, entries] of reserved) {
        entries.push(ticket);
        buckets.set(key,entries);
      }
      if (action === 'LOGIN') res.once('finish', () => {
        if (res.statusCode !== 200) return;
        for (const [key, entries] of reserved) {
          const i = entries.indexOf(ticket);
          if (i !== -1) entries.splice(i,1);
          if (!entries.length && buckets.get(key) === entries) buckets.delete(key);
        }
      });
      next();
    };
  }
  const reset = limit('RESET', 20, 100);
  const email = limit('EMAIL', 5, 100);
  return {
    email: (req,res,next) => typeof req.body?.email === 'string' && req.body.email.trim().toLowerCase() !== req.user.email?.trim().toLowerCase()
      ? email(req,res,next) : next(),
    login: limit('LOGIN', 10, 150),
    register: limit('REGISTER', 5, 60),
    password: limit('PASSWORD', 5, 100),
    adminReset: (req, res, next) => {
      if (req.params.resource !== 'students') return next();
      const checkPassword = () => req.body?.password !== undefined ? reset(req,res,next) : next();
      return req.body?.email !== undefined ? email(req,res,checkPassword) : checkPassword();
    }
  };
}
