import {isIP} from 'node:net';

// One trusted Railway project: only the public HTTP edge and private MySQL.
// Never expose the container via a TCP proxy or share this network with tenants.
export function railwayConfig(env) {
  const fail = () => { throw Error('Invalid Railway demo configuration'); };
  const domain = env.RAILWAY_PUBLIC_DOMAIN;
  const db = URL.canParse(env.DATABASE_URL) && new URL(env.DATABASE_URL);
  const clients = (env.EDUPATH_DEMO_IPS || '').split(',').map(ip=>ip.trim());
  if (env.NODE_ENV !== 'production' || !env.PORT || env.AUTH_TRUSTED_PROXIES ||
      !domain || !/^[a-z0-9-]+\.up\.railway\.app$/.test(domain) ||
      env.CLIENT_ORIGIN !== 'https://'+domain || clients.some(ip=>!isIP(ip)) ||
      env.RAILWAY_VOLUME_MOUNT_PATH !== '/var/lib/edupath' ||
      !db || db.protocol !== 'mysql:' || db.hostname !== 'mysql.railway.internal' ||
      db.port !== '3306' || db.pathname !== '/edupath_fyp' || db.hash ||
      db.search !== '?connection_limit=3&pool_timeout=10' ||
      env.DEEPSEEK_STUDENT_ENABLED !== 'false' || env.DEEPSEEK_SYNTHETIC_USER_IDS ||
      !['true','false'].includes(env.DEEPSEEK_DEMO_ENABLED) ||
      env.DEEPSEEK_DEMO_LEDGER !== '/var/lib/edupath/ai/spend.log') fail();
  return {domain,clients:new Set(clients)};
}

export function railwayEdge(app,{domain,clients}) {
  app.set('trust proxy',1);
  app.use((req,res,next)=>{
    // The internal platform probe gets no application/session data.
    if(req.method==='GET' && req.url==='/readyz' && req.headers.host==='healthcheck.railway.app')
      return res.set('Cache-Control','no-store').status(200).end();
    const ip=req.headers['x-real-ip'];
    if(req.headers.host!==domain || !req.headers['x-railway-edge'] ||
       req.headers['x-forwarded-proto']!=='https' || !clients.has(ip))
      return res.status(403).end();
    // Ignore browser-supplied forwarding chains, including for auth throttling.
    req.headers['x-forwarded-for']=ip;
    req.headers['x-forwarded-host']=domain;
    next();
  });
  app.all(['/register','/api/auth/register'],(_req,res)=>res.status(403).end());
}
