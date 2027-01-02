import { isIP } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { railwayConfig,railwayEdge } from './railway.js';
import {restrictExhibition} from './exhibition.js';
import {guardianPath,guardianNotice,guardianVersion,ollamaNotice,ollamaVersion,guardianWorker,workerGuardianVersion,workerGuardianNotice} from './guardianNotice.js';

const developmentOrigins = [
  'http://edupath.test:8080', 'http://localhost:5173',
  'http://127.0.0.1:5173', 'http://127.0.0.1:5275'
];
const policy = [
  "default-src 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:", "font-src 'self' data:", "connect-src 'self'",
  "manifest-src 'self'", "worker-src 'self' blob:"
].join('; ');

function list(value) {
  return value ? value.split(',').map(s => s.trim()) : [];
}

export function securityConfig(env, secret) {
  const mode = env.NODE_ENV ?? 'development';
  if (!['production','development','test'].includes(mode)) throw Error('Invalid NODE_ENV');
  const production = mode === 'production';
  const origins = list(env.CLIENT_ORIGIN);
  if (!production) origins.push(...developmentOrigins);
  if (!origins.length || origins.some(value => {
    if (!URL.canParse(value)) return true;
    const url = new URL(value);
    return url.origin !== value || value.includes('*') ||
      !(url.protocol === 'https:' || (!production && url.protocol === 'http:'));
  })) throw Error('Configure CLIENT_ORIGIN with explicit canonical origins');

  const proxies = list(env.AUTH_TRUSTED_PROXIES);
  const railway = env.EDUPATH_RAILWAY_DEMO==='true'||env.EDUPATH_RAILWAY_STUDENTS==='true' ? railwayConfig(env) : null;
  for (const proxy of proxies) {
    const [ip,mask,...extra] = proxy.split('/');
    const family = isIP(ip);
    if (!family || extra.length || (mask !== undefined &&
      (!/^[1-9]\d*$/.test(mask) || Number(mask) > (family === 4 ? 32 : 128))) ||
      (production && (mask !== undefined || ['::','0.0.0.0'].includes(ip))))
      throw Error('Invalid AUTH_TRUSTED_PROXIES');
  }
  if (production) {
    if (!railway && !proxies.length) throw Error('Configure the exact TLS proxy address in AUTH_TRUSTED_PROXIES');
    // Require at least 32 random bytes in canonical unpadded base64url form.
    if (!secret || !/^[A-Za-z0-9_-]{43,256}$/.test(secret) ||
        Buffer.from(secret,'base64url').toString('base64url') !== secret ||
        new Set(Buffer.from(secret,'base64url')).size < 16)
      throw Error('Configure a strong randomly generated JWT_SECRET');
    const db = URL.canParse(env.DATABASE_URL) ? new URL(env.DATABASE_URL) : null;
    if (!db || db.protocol !== 'mysql:' || !db.hostname || !db.username || !db.password || db.pathname.length < 2)
      throw Error('Configure a private MySQL DATABASE_URL');
    if (env.PORT !== undefined && (!/^[1-9]\d{0,4}$/.test(env.PORT) || Number(env.PORT)>65535))
      throw Error('Invalid PORT');
  }
  return { production, origins:new Set(origins), proxies, railway };
}

export function secureHttp(app, secret, env = process.env) {
  const {production,origins,proxies,railway} = securityConfig(env,secret);
  app.disable('x-powered-by');
  if (proxies.length) app.set('trust proxy',proxies);
  if (railway) railwayEdge(app,railway);
  app.use((req,res,next) => {
    res.set({
      'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY', 'Referrer-Policy':'no-referrer',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy':policy
    });
    if (production) {
      // Node listens on loopback behind one TLS terminator. Never redirect a
      // plaintext POST or rely on a client-provided Host to construct a URL.
      if (!req.secure || req.get('X-Forwarded-Proto') !== 'https')
        return res.status(403).json({message:'HTTPS required.'});
      res.set('Strict-Transport-Security','max-age=31536000');
    }
    res.vary('Origin');
    const origin = req.get('Origin');
    if (origin !== undefined && !origins.has(origin))
      return res.status(403).json({message:'Origin not permitted.'});
    next();
  });
  app.get(guardianPath,(_req,res)=>res.type('text/plain').send(env.EDUPATH_LOCAL_STUDENTS==='true'
    ? ollamaVersion+'\n\n'+ollamaNotice : guardianWorker(env)?workerGuardianVersion+'\n\n'+workerGuardianNotice:guardianVersion+'\n\n'+guardianNotice));
  if(railway&&env.EDUPATH_EXHIBITION==='true')restrictExhibition(app,env);
  app.use(cors({
    origin:(origin,done) => done(null,!!origin && origins.has(origin)),
    methods:['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'],
    allowedHeaders:['Content-Type','Authorization','If-Match'],
    exposedHeaders:['Retry-After','Content-Disposition']
  }));
  return production;
}

// Only serve audited browser assets, not the repository, raw dist tree or Vite.
export function productionFrontend(app) {
  const root = fileURLToPath(new URL('../dist/',import.meta.url));
  const assets = express.static(root,{index:false,redirect:false,cacheControl:false});
  app.get(/^\/(?:assets\/[\w.-]+\.(?:js|css|woff2?)|images\/[\w/-]+\.(?:svg|webp|png|jpe?g)|favicon\.ico|robots\.txt|site\.webmanifest)$/,assets);
  app.get(/^\/(?:index\.html|login|register|(?:admin|student)(?:\/[\w-]+)*\/?)?$/,(_req,res,next)=>{
    res.sendFile(join(root,'index.html'),{cacheControl:false},error=>{if(error)next(error);});
  });
  app.use((_req,res)=>res.status(404).end());
}
