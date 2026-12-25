// Render a three.js page frame by frame (deterministic, GPU when available).
//   node tools/render3d.mjs still <page> <outDir> <t1> <t2> ...   -> JPEG stills + sheet.jpg
//   node tools/render3d.mjs video <page> <out.mp4> [fps=30] [t0] [t1] -> silent MP4 (H.264 crf 16)
// <page> is relative to the project root, which is served over http (ES modules need it).
// The page must expose window.OPENER = { ready, DURATION, seekFrame(t) } and window.grab(q) -> JPEG data URL.
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CHROME, GPU_ARGS } from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , mode, page, out, ...rest] = process.argv;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/${page.replace(/\\/g, '/')}`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 600000,
  args: ['--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', ...GPU_ARGS] });
const tab = await browser.newPage();
tab.on('pageerror', e => console.log('page error:', e.message));
tab.on('console', m => { if (['error', 'warn'].includes(m.type()) || m.text().startsWith('[page]')) console.log(`[${m.type()}]`, m.text()); });
await tab.setViewport({ width: Number(process.env.VW || 1080), height: Number(process.env.VH || 1920), deviceScaleFactor: 1 });
await tab.goto(url + (url.includes('?') ? '&' : '?') + (mode === 'still' ? 'label=1' : 'clean=1'), { waitUntil: 'load', timeout: 120000 });
await tab.waitForFunction('window.OPENER && window.OPENER.ready', { timeout: 300000 });
console.log('renderer:', await tab.evaluate(() => window.OPENER.gpu || '?'));

async function grab(t) {
  const data = await tab.evaluate(async t => { await window.OPENER.seekFrame(t); return window.grab(0.94); }, t);
  return Buffer.from(data.split(',')[1], 'base64');
}

if (mode === 'still') {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^s\d+\.jpg$/.test(f)) fs.unlinkSync(path.join(out, f));
  const times = rest.map(Number);
  for (let i = 0; i < times.length; i++) fs.writeFileSync(path.join(out, `s${String(i).padStart(2, '0')}.jpg`), await grab(times[i]));
  const cols = Math.min(times.length, Number(process.env.COLS || 6));
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(out, 's%02d.jpg'), '-vf', `scale=${process.env.TW || 360}:-1,tile=${cols}x${Math.ceil(times.length / cols)}:padding=6:color=white`, '-frames:v', '1', path.join(out, 'sheet.jpg')]);
  console.log(`${times.length} stills -> ${out}`);
} else {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  const FPS = Number(rest[0] || 30);
  const DUR = await tab.evaluate(() => window.OPENER.DURATION);
  const f0 = Math.round(Number(rest[1] || 0) * FPS), f1 = Math.round(Number(rest[2] || DUR) * FPS);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = f0; i < f1; i++) {
    const buf = await grab(i / FPS);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((i - f0) % FPS === 0) process.stdout.write(`\r${i - f0}/${f1 - f0}  ${((Date.now() - t0) / Math.max(1, i - f0)).toFixed(0)} ms/frame   `);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log(`\n${f1 - f0} frames @ ${FPS} fps -> ${out}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
await browser.close(); server.close();
