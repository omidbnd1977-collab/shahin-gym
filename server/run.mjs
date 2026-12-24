import { createServer, preview } from 'vite';
import { resolve } from 'node:path';
import { createChallengeApi } from './challenge-api.mjs';

const dev = process.argv[2] === 'dev';
const secure = !dev && process.env.NODE_ENV === 'production';
const path = process.env.CHALLENGE_DB_PATH || (dev ? resolve('.data/challenges.sqlite') : undefined);
let api;
try {
  if (path) api = createChallengeApi({
    path,
    adminUsername: process.env.CHALLENGE_ADMIN_USERNAME,
    adminPassword: process.env.CHALLENGE_ADMIN_PASSWORD,
    secure,
    origin: process.env.CHALLENGE_ORIGIN,
  });
  else console.warn('Challenges disabled: set CHALLENGE_DB_PATH to a persistent database file.');
} catch (error) {
  console.error('Challenges unavailable:', error.message);
}
function middleware(req, res, next) {
  if (api) return api.middleware(req, res, next);
  if (!/^\/api\/challenges(?:[/?]|$)/.test(req.url ?? '')) return next();
  res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ error: 'بخش چالش‌ها هنوز راه‌اندازی نشده است؛ با مدیریت باشگاه تماس بگیرید.', code: path ? 'CHALLENGES_UNAVAILABLE' : 'CHALLENGES_NOT_CONFIGURED' }));
}
const plugin = {
  name: 'shahin-challenges-api',
  configureServer(server) { server.middlewares.use(middleware); },
  configurePreviewServer(server) { server.middlewares.use(middleware); },
};
const port = Number(process.env.PORT ?? (dev ? 5173 : 4173));
const host = process.env.HOST || '0.0.0.0';
const config = { plugins: [plugin], server: { host, port, strictPort: true }, preview: { host, port, strictPort: true } };
const server = dev ? await createServer(config) : await preview(config);
if (dev) await server.listen();
server.printUrls();
