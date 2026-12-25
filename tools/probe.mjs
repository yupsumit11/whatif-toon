// node tools/probe.mjs <page> <t> "<js expression using window.DBG>"  -> prints the value after seeking to t
import puppeteer from 'puppeteer-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { CHROME, GPU_ARGS } from './browser.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , page, t, expr] = process.argv;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: GPU_ARGS });
const tab = await browser.newPage(); tab.on('pageerror', e => console.log('page error:', e.message));
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page}`, { waitUntil: 'load' });
await tab.waitForFunction('window.OPENER && window.OPENER.ready', { timeout: 300000 });
for (const tt of t.split(',')) console.log(tt, JSON.stringify(await tab.evaluate(async (tt, expr) => { await window.OPENER.seekFrame(+tt); return eval(expr); }, +tt, expr)));
await browser.close(); server.close();
