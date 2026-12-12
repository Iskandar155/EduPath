// Starts the unchanged frontend against the isolated local backend, never port4000.
import { readIsolation, connectIsolation } from './phase4g-isolation.mjs';
import { createServer } from 'vite';
const config = readIsolation(process.argv[2]);
if (!config.ready) throw Error('Incomplete isolated environment.');
const db = await connectIsolation(config); await db.$disconnect();
const marker = await fetch('http://127.0.0.1:4001/api/demo-isolation', { signal: AbortSignal.timeout(5000) }).then(r => r.json());
if (marker.kind !== config.kind || marker.databaseName !== config.databaseName) throw Error('Backend is not this isolated demo. Refusing to start frontend.');
const vite = await createServer({
  define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
  server: { host: '127.0.0.1', port: 5174, strictPort: true, proxy: {
    '/api': { target: 'http://127.0.0.1:4001', changeOrigin: true },
    '/uploads': { target: 'http://127.0.0.1:4001', changeOrigin: true }
  } }
});
await vite.listen();
if (process.send) process.send({ event: 'ready', port: 5174 });
else console.log('Synthetic-only demo frontend: http://127.0.0.1:5174');
const close = () => vite.close().finally(() => process.exit(0));
process.once('SIGINT', close); process.once('SIGTERM', close);
process.on('message', message => { if (message === 'stop') close(); });
