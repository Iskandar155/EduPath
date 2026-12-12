// Local-only demo/test backend. Requires an explicitly validated private marker.
import { readIsolation, connectIsolation } from './phase4g-isolation.mjs';
import { dirname, resolve } from 'node:path';
import express from 'express';
// Capture before the application loads .env (which may contain production PORT).
const demoPort = Number(process.env.PORT || 4001);
const config = readIsolation(process.argv[2]);
if (!config.ready) throw Error('Incomplete isolated environment.');
process.env.DATABASE_URL = config.databaseUrl;
process.env.JWT_SECRET = config.jwtSecret;
process.env.COURSE_RECOMMENDATION_PREVIEW_ENABLED = 'true';
process.env.COURSE_RECOMMENDATION_ML_EXPERIMENT_ENABLED = process.env.EDUPATH_DEMO_ML === 'true' ? 'true' : 'false';
process.env.COURSE_RECOMMENDATION_MODEL = 'five-field-v1';
const { createApp } = await import('../server/index.js');
const db = await connectIsolation(config);
const app = express();
app.get('/api/demo-isolation', (_req, res) => res.json({ kind: config.kind, databaseName: config.databaseName }));
app.use(createApp(db, { uploadsDir: resolve(dirname(process.argv[2]), 'uploads') }));
const server = app.listen(demoPort, '127.0.0.1', () => {
  const port = server.address().port;
  if (process.send) process.send({ event: 'ready', port });
  else console.log('Synthetic-only EduPath API: http://127.0.0.1:' + port);
});
const close = () => server.close(() => db.$disconnect().finally(() => process.exit(0)));
process.once('SIGTERM', close); process.once('SIGINT', close);
process.on('message', message => { if (message === 'stop') close(); });
