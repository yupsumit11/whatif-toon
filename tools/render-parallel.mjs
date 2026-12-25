// Renders a film in N browser windows at once and joins the parts without re-encoding.
//   node tools/render-parallel.mjs <page> <out.mp4> [parts=4] [fps=30]
import { spawn, spawnSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [, , page, out, N = '4', FPS = '30'] = process.argv, n = +N, fps = +FPS;
const pr = spawnSync('node', [path.join(HERE, 'probe.mjs'), page, '0', 'window.DURATION'], { encoding: 'utf8' }), line = pr.stdout.split(/\r?\n/).filter(l => l.startsWith('0 ')).pop();
if (!line) { console.error('could not read the length of the film:\n' + pr.stdout + pr.stderr); process.exit(1); }
const frames = Math.round(JSON.parse(line.slice(2)) * fps), dir = out.replace(/\.mp4$/, '') + '-parts', t0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
const cut = i => Math.round(frames * i / n) / fps, part = i => path.join(dir, `p${i}.mp4`); console.log(`${frames} frames in ${n} parts`);
const codes = await Promise.all(Array.from({ length: n }, (_, i) => new Promise(r => { const log = fs.openSync(path.join(dir, `p${i}.log`), 'w'); spawn('node', [path.join(HERE, 'render3d.mjs'), 'video', page, part(i), FPS, String(cut(i)), String(cut(i + 1))], { stdio: ['ignore', log, log] }).on('close', c => { console.log(`part ${i + 1} of ${n} done`); r(c); }); })));
if (codes.some(c => c)) { console.error('a part failed: see', dir); process.exit(1); }
fs.writeFileSync(path.join(dir, 'list.txt'), codes.map((_, i) => `file 'p${i}.mp4'`).join('\n')); const j = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-c', 'copy', out], { stdio: 'inherit' });
if (j.status) process.exit(1); console.log(`${out}: ${frames} frames in ${((Date.now() - t0) / 60000).toFixed(1)} minutes`);
