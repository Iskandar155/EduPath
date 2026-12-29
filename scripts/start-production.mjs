// npm run dev remains the separate Laragon launcher.
process.env.NODE_ENV = 'production';
const { startApi } = await import('../server/index.js');
startApi('127.0.0.1');
