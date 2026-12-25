// The world of "What If You Held the Moon?": town, roofs, Moon, rope, people.
import * as THREE from 'three';
import * as T from './toon.js';
const { V, toon, mesh, noInk, tex, rng } = T;
export const stripes = (a, b, n) => tex(32, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; for (let i = 0; i < n; i++) g.fillRect(0, (i + 0.5) * h / n, w, h / n / 2); });
export function dozy(parent) {
  const m = n => toon(0xffffff, { map: stripes('#f6f8ff', '#5b8cff', n) });
  return new T.Puppet(parent, { skin: 0x9bf0cf, nose: 0x68d8b0, blush: 0xff9aa8, topMat: m(5), legMat: m(4), capMat: m(8) });
}
const SKIN = [0xf2c9a5, 0xd99d73, 0x9a6544, 0xf7dcc2, 0xb97c55, 0x6f4630], ROBE = [0x7f8be0, 0x5fa6c9, 0x9a86d6, 0xb9c4ea, 0x4f73b8, 0x7a6fb8, 0x86b7d8, 0x5c62a8], HAIR = [0x2b2442, 0x4a3350, 0xb9bfd8, 0x6b4a3a, 0x20284f, 0xdadff0];
export function townie(parent, i) {
  const r = rng(i * 7919 + 101); for (let k = 0; k < 4; k++) r(); const pick = a => a[Math.floor(r() * a.length)], skin = SKIN[(i * 5 + 1) % 6], big = r();
  const st = r() < 0.4; const rb = ROBE[(i * 3) % 8]; const top = st ? toon(0xffffff, { map: stripes('#' + new THREE.Color(pick(ROBE)).getHexString(), '#e6ebff', 6) }) : toon(rb);
  const p = new T.Puppet(parent, { skin, nose: new THREE.Color(skin).multiplyScalar(0.88), hand: skin, cuff: 0xe6ebff, shoe: pick([0xe6ebff, 0x39407c, 0xb9a6e0]), topMat: top, legMat: toon(pick(ROBE)), legH: 0.62 + big * 0.2, bodyH: 0.86 + r() * 0.16, bodyR: 0.37 + r() * 0.14, headS: 0.66 + r() * 0.08, limb: 0.105, cap: false, hair: HAIR[(i * 7 + 3) % 6], hairStyle: i % 4, armL: 0.98 });
  p.root.scale.setScalar(1.12 + big * 0.18); p.seed = i; return p;
}

// ---------- sky ----------
export function sky(scene) {
  const u = { lo: { value: new THREE.Color(0x5a78dc) }, mid: { value: new THREE.Color(0x27388f) }, hi: { value: new THREE.Color(0x0d1547) } };
  const m = noInk(new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 p; uniform vec3 lo, mid, hi; void main(){ float y = normalize(p).y; vec3 c = mix(lo, mid, smoothstep(-0.02, 0.28, y)); c = mix(c, hi, smoothstep(0.25, 0.85, y)); gl_FragColor = vec4(c, 1.); }' })));
  scene.add(m); const r = rng(77), N = 420, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) { const th = r() * 6.283, y = 0.06 + r() * 0.92, q = Math.sqrt(1 - y * y); pos.set([Math.cos(th) * q * 380, y * 380, Math.sin(th) * q * 380], i * 3); sz[i] = r() < 0.12 ? 15 : 5 + r() * 4; ph[i] = r() * 6.28; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const su = { t: { value: 0 }, k: { value: T.SS } }; const st = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: su, vertexShader: 'attribute float sz, ph; uniform float t, k; varying float a, big; void main(){ big = step(12., sz); a = 0.72 + 0.28 * sin(t * 2.2 + ph); gl_PointSize = sz * k * (0.9 + 0.1 * sin(t * 2.2 + ph)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying float a, big; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = big > .5 ? abs(q.x * q.y) * 14. + length(q) * .9 : length(q); float v = 1. - smoothstep(.72, .95, d); if (v < .02) discard; gl_FragColor = vec4(vec3(1., .97, .86), v * a); }' }));
  st.layers.set(1); st.frustumCulled = false; scene.add(st); return { m, st, u, at: (t, cam) => { su.t.value = t; m.position.copy(cam.position); st.position.copy(cam.position); } };
}
export function cloud(parent, x, y, z, s, seed) { const g = new THREE.Group(), r = rng(seed), mt = toon(0x8fa4ec, { rim: 0.4 }); let id = null; for (let i = 0; i < 6; i++) { const m = mesh(new THREE.SphereGeometry(1, 24, 16), mt, g, (i - 2.5) * 1.05, (r() - 0.3) * 0.5, (r() - 0.5) * 0.8, false); const k = 0.75 + r() * 0.6 - Math.abs(i - 2.5) * 0.12; m.scale.set(k * 1.25, k * 0.72, k * 0.8); m.userData.id = 900 + seed; } g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); return g; }

// ---------- the Moon, tied like a parcel ----------
export const ropeTex = () => tex(64, 64, (g, w, h) => { g.fillStyle = '#f0cf98'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9743c'; g.lineWidth = 9; for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(-8, i * 32 + 8); g.lineTo(w + 8, i * 32 + 40); g.stroke(); } }, [2, 1]);
export function moon(parent, R) {
  const map = tex(2048, 1024, (g, w, h) => { g.fillStyle = '#fff3c4'; g.fillRect(0, 0, w, h); const r = rng(4242), done = [];
    for (let i = 0; i < 90 && done.length < 46; i++) { const y = h * (0.12 + r() * 0.76), k = 1 / Math.max(0.35, Math.sin(Math.PI * y / h)), q = 14 + Math.pow(r(), 2.2) * 92, x = r() * w; if (done.some(d => Math.hypot((d[0] - x) / k, d[1] - y) < (d[2] + q) * 1.12)) continue; done.push([x, y, q]);
      for (const ox of [-w, 0, w]) { g.fillStyle = '#e9cf8e'; g.beginPath(); g.ellipse(x + ox, y, q * k, q, 0, 0, 7); g.fill(); g.fillStyle = '#f6e2a9'; g.beginPath(); g.ellipse(x + ox + q * k * 0.16, y + q * 0.16, q * k * 0.78, q * 0.78, 0, 0, 7); g.fill(); } } });
  const g = new THREE.Group(); parent.add(g); const spin = new THREE.Group(); g.add(spin);
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, d: { value: V(-0.45, 0.42, 0.78).normalize() } }, vertexShader: 'varying vec2 u; varying vec3 n; void main(){ u = uv; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; varying vec3 n; uniform sampler2D map; uniform vec3 d; void main(){ vec3 c = texture2D(map, u).rgb; float l = dot(normalize(n), d); float w = fwidth(l); vec3 s = mix(vec3(.72,.60,.62), vec3(.90,.84,.80), smoothstep(-.02-w,-.02+w,l)); s = mix(s, vec3(1.), smoothstep(.30-w,.30+w,l)); gl_FragColor = vec4(c * s, 1.); }' });
  const ball = mesh(new THREE.SphereGeometry(R, 96, 64), mat, spin, 0, 0, 0, false); ball.rotation.y = 2.2; const rt = ropeTex(); rt.repeat.set(3, 1);
  const loops = []; for (const [ax, id] of [[0, 1], [Math.PI / 2, 2]]) { const tb = new T.Tube(120, 10, toon(0xffffff, { map: rt, rim: 0 }), spin, { vRep: 60, sh: false }); tb.set(u => V(Math.cos(u * 6.2832) * R * 1.012 * Math.cos(ax), Math.sin(u * 6.2832) * R * 1.012, Math.cos(u * 6.2832) * R * 1.012 * Math.sin(ax)), R * 0.028); loops.push(tb); }
  const kn = mesh(new THREE.SphereGeometry(R * 0.075, 20, 14), toon(0xf0cf98, { rim: 0 }), spin, 0, -R * 1.05, 0, false); kn.scale.set(1.3, 0.8, 1.1);
  return { g, spin, R, knot: () => { spin.updateWorldMatrix(true, false); return V(0, -R * 1.08, 0).applyMatrix4(spin.matrixWorld); } };
}
export function rope(parent, n = 90, vRep = 90) { const rt = ropeTex(); rt.repeat.set(1, 1); return new T.Tube(n, 10, toon(0xffffff, { map: rt }), parent, { vRep }); }

// ---------- houses ----------
const WALL = [0x6f80d8, 0x8a7fd6, 0x5f93cf, 0x7b6fc4, 0x92a2e6, 0x5a6cc4], ROOF = [0x3a3f8f, 0x47408f, 0x2f4a8a, 0x3d3580];
export function house(parent, x, z, { w = 5, h = 6, d = 5, face = 1, seed = 1, lit = 1, roofH = 2.2 } = {}) {
  const r = rng(seed * 131 + 7); r(); r(); const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; parent.add(g); const wall = toon(WALL[Math.floor(r() * WALL.length)]), roof = toon(ROOF[Math.floor(r() * ROOF.length)]);
  mesh(new THREE.BoxGeometry(w, h, d), wall, g, 0, h / 2, 0);
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.35, 0); s.lineTo(w / 2 + 0.35, 0); s.lineTo(0, roofH); s.closePath(); const pg = new THREE.ExtrudeGeometry(s, { depth: d + 0.6, bevelEnabled: false }); mesh(pg, roof, g, 0, h - 0.05, -d / 2 - 0.3);
  const gable = new THREE.Shape(); gable.moveTo(-w / 2 + 0.1, 0); gable.lineTo(w / 2 - 0.1, 0); gable.lineTo(0, roofH * 0.82); gable.closePath(); mesh(new THREE.ShapeGeometry(gable), wall, g, 0, h - 0.02, d / 2 + 0.32);
  mesh(new THREE.BoxGeometry(0.7, 1.7, 0.7), wall, g, w * 0.26, h + roofH * 0.75, -d * 0.1); const wins = [];
  const win = (px, py, ww, wh) => { const fr = mesh(new THREE.BoxGeometry(ww + 0.24, wh + 0.24, 0.12), toon(0xdfe6ff), g, px, py, d / 2 + 0.03); const on = r() < lit; const pane = mesh(new THREE.BoxGeometry(ww, wh, 0.1), toon(on ? 0xffd45e : 0x26337a, { glow: on ? 1 : 0 }), g, px, py, d / 2 + 0.07, false); mesh(new THREE.BoxGeometry(0.07, wh, 0.1), fr.material, g, px, py, d / 2 + 0.1, false); mesh(new THREE.BoxGeometry(ww, 0.07, 0.1), fr.material, g, px, py, d / 2 + 0.1, false); wins.push(pane); };
  const cols = w > 5 ? 3 : 2, rows = Math.floor((h - 2.4) / 2.0); for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) win((b - (cols - 1) / 2) * (w / cols) * 0.95, 3.4 + a * 2.0, 0.85, 1.15);
  mesh(new THREE.BoxGeometry(1.15, 2.1, 0.14), toon([0x3c4596, 0x2e6b8f, 0x5a3f86][Math.floor(r() * 3)]), g, -w * 0.2, 1.05, d / 2 + 0.05); win(w * 0.22, 1.45, 1.1, 1.1); { const on = r() < lit; wins.push(mesh(new THREE.CircleGeometry(0.32, 24), toon(on ? 0xffd45e : 0x26337a, { glow: on ? 1 : 0 }), g, 0, h + roofH * 0.34, d / 2 + 0.34, false)); }
  return { g, wins };
}
export const lightWin = (p, on) => { p.material.color.set(on ? 0xffd45e : 0x26337a); p.material.userData.glow.value = on ? 1 : 0; };
export function lamp(parent, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g); const m = toon(0x252c66); mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 12), m, g, 0, 1.7, 0); mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 12), m, g, 0, 0.15, 0); mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.55, 8), toon(0xffe08a, { glow: 1 }), g, 0, 3.65, 0, false); mesh(new THREE.ConeGeometry(0.4, 0.32, 8), m, g, 0, 4.06, 0); return g; }
export const cobbles = () => tex(1024, 1024, (g, w, h) => { g.fillStyle = '#6673c9'; g.fillRect(0, 0, w, h); const r = rng(99); for (let y = 0; y < 16; y++) for (let x = -1; x < 10; x++) { const X = x * 113.8 + (y % 2) * 56.9, Y = y * 64; g.fillStyle = r() < 0.18 ? '#7886d8' : r() < 0.25 ? '#707dd0' : '#6673c9'; g.strokeStyle = '#4a56a8'; g.lineWidth = 6; g.beginPath(); g.roundRect(X + 5, Y + 5, 104, 54, 18); g.fill(); g.stroke(); } }, [22, 40]);
export function feather(parent) { const g = new THREE.Group(); parent.add(g); const s = new THREE.Shape(); s.moveTo(0, -0.17); s.bezierCurveTo(0.13, -0.10, 0.12, 0.09, 0.05, 0.20); s.bezierCurveTo(0.0, 0.17, -0.03, 0.15, -0.035, 0.09); s.lineTo(-0.075, 0.085); s.bezierCurveTo(-0.11, 0.0, -0.09, -0.10, 0, -0.17); const m = mesh(new THREE.ShapeGeometry(s, 16), toon(0xffffff, { side: THREE.DoubleSide, glow: 0.7 }), g); mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.42, 6), toon(0xc9d4ff), g, 0, -0.05, 0.006); return g; }

// ---------- Dozy's family and the kid ----------
export function grandma(parent) {
  const t = () => toon(0xffffff, { map: tex(256, 256, (g, w, h) => { g.fillStyle = '#b9a2ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3ecff'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * 43 + 10, y * 51 + 25, 8, 0, 7); g.fill(); } }) });
  return new T.Puppet(parent, { skin: 0x9bf0cf, nose: 0x68d8b0, blush: 0xff9aa8, topMat: t(), legMat: t(), cap: false, hair: 0xf4f1ff, hairStyle: 1, glasses: 0x5a4a9a, bodyR: 0.44, bodyH: 0.66 });
}
export function kid(parent) { return new T.Puppet(parent, { skin: 0xe0a77c, nose: 0xcf9268, hand: 0xe0a77c, cuff: 0xffffff, shoe: 0xfff0b8, topMat: toon(0xffffff, { map: stripes('#ffe38a', '#ffd257', 4) }), legMat: toon(0xffdc74), cap: false, hair: 0x3a2850, hairStyle: 2, blush: 0xff8f8f }); }
// Dozy after a night of snow: the same body, all white, with lumps
export function snowman(parent) { const w = () => toon(0xf6faff); const p = new T.Puppet(parent, { skin: 0xf6faff, nose: 0x68d8b0, topMat: w(), legMat: w(), cuff: 0xf6faff, shoe: 0xf6faff, capMat: w() }); const r = rng(17);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, m = mesh(new THREE.SphereGeometry(1, 20, 14), w(), p.head, Math.cos(a) * 0.46, 1.02 + r() * 0.08, Math.sin(a) * 0.46); m.scale.set(0.19 + r() * 0.05, 0.15 + r() * 0.06, 0.19); m.userData.id = 990; }
  { const m = mesh(new THREE.SphereGeometry(1, 20, 14), w(), p.head, 0.12, 1.62, -0.05); m.scale.set(0.30, 0.17, 0.28); m.userData.id = 990; }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, m = mesh(new THREE.SphereGeometry(1, 20, 14), w(), p.torso, Math.cos(a) * 0.36, 0.05 + r() * 0.1, Math.sin(a) * 0.36); m.scale.set(0.3, 0.2 + r() * 0.08, 0.3); m.userData.id = 991; } return p; }

// ---------- things to hold ----------
export function umbrella(parent) { const g = new THREE.Group(); parent.add(g); for (let i = 0; i < 8; i++) { const m = mesh(new THREE.SphereGeometry(1.15, 8, 12, i * PI4, PI4, 0, 1.25), toon(i % 2 ? 0x2fb3a8 : 0xeafffb, { side: THREE.DoubleSide }), g, 0, -0.62, 0); m.scale.y = 0.78; } mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 10), toon(0x5a4a9a), g, 0, -0.95, 0); mesh(new THREE.SphereGeometry(0.05, 10, 8), toon(0x5a4a9a), g, 0, 0.31, 0); return g; }
const PI4 = Math.PI / 4;
export function noodles(parent) { const g = new THREE.Group(); parent.add(g); const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 1.45; pts.push(new THREE.Vector2(Math.max(0.09, Math.sin(a) * 0.34), 0.34 - Math.cos(a) * 0.34)); } mesh(new THREE.LatheGeometry(pts, 32), toon(0x4fa3ff, { side: THREE.DoubleSide }), g); mesh(new THREE.TorusGeometry(0.338, 0.022, 8, 36), toon(0xffffff), g, 0, 0.30, 0).rotation.x = Math.PI / 2;
  const r = rng(8); for (let i = 0; i < 9; i++) { const m = mesh(new THREE.TorusGeometry(0.09 + r() * 0.12, 0.026, 8, 24), toon(0xffe08a), g, (r() - 0.5) * 0.16, 0.29 + r() * 0.05, (r() - 0.5) * 0.16); m.rotation.set(1.3 + r() * 0.5, r() * 2, 0); } return g; }
export function sock(parent, a = '#ffffff', b = '#38b6a8') { const s = new THREE.Shape(); s.moveTo(-0.16, 0); s.lineTo(0.16, 0); s.lineTo(0.16, -0.48); s.bezierCurveTo(0.17, -0.6, 0.42, -0.58, 0.44, -0.74); s.bezierCurveTo(0.44, -0.9, 0.1, -0.92, -0.05, -0.86); s.bezierCurveTo(-0.18, -0.8, -0.16, -0.6, -0.16, -0.48); s.closePath(); return cloth(parent, s, a, b); }
export function shorts(parent, a = '#ffffff', b = '#7f8be0') { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.62, -0.78); s.lineTo(0.1, -0.84); s.lineTo(0, -0.42); s.lineTo(-0.1, -0.84); s.lineTo(-0.62, -0.78); s.closePath(); return cloth(parent, s, a, b, true); }
export function sheet(parent, w = 1.7, h = 1.7, c = 0xf4f7ff) { const g = new THREE.Group(); parent.add(g); const m = mesh(new THREE.PlaneGeometry(w, h, 12, 12), toon(c, { side: THREE.DoubleSide }), g, 0, -h / 2, 0); g.userData = { p0: m.geometry.attributes.position.array.slice(), m, h }; return g; }
export function flap(g, t, k) { const { p0, m, h } = g.userData, p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p0[i * 3], y = p0[i * 3 + 1], d = (h / 2 - y) / h; p.setZ(i, Math.sin(x * 3 + t * 7) * 0.09 * d + k * d * d * 1.5); } p.needsUpdate = true; m.geometry.computeVertexNormals(); }
function cloth(parent, shape, a, b, dots) { const map = tex(128, 256, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; if (dots) for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * 43 + 10, y * 43 + 20, 9, 0, 7); g.fill(); } else for (let i = 0; i < 5; i++) g.fillRect(0, i * 52 + 8, w, 24); }, [1, 1]); const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false }); const g = new THREE.Group(); parent.add(g); mesh(geo, toon(0xffffff, { map }), g, 0, 0, -0.025); return g; }

// ---------- the true part: Earth with its real continents ----------
export function earth(parent, R, land) {
  const map = tex(2048, 1024, (g, w, h) => { g.fillStyle = '#3f86f0'; g.fillRect(0, 0, w, h); g.lineJoin = 'round'; const path = r => { g.beginPath(); for (const off of [-360, 0, 360]) { let k = 0, pa = r[0][0]; r.forEach(([a, b], i) => { if (Math.abs(a - pa) > 180 && Math.abs(b) < 84) k += a < pa ? 360 : -360; pa = a; const x = (a + k + off + 180) / 360 * w, y = (90 - b) / 180 * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); } };
    for (const p of land) { path(p[0]); g.strokeStyle = '#6fb0ff'; g.lineWidth = 20; g.stroke(); } for (const p of land) { path(p[0]); g.fillStyle = Math.max(...p[0].map(q => q[1])) < -60 ? '#f4f8ff' : '#7ed492'; g.fill(); g.strokeStyle = '#1d3f86'; g.lineWidth = 4; g.stroke(); }
    const ic = g.createLinearGradient(0, 0, 0, h * 0.06); g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, w, h * 0.035); });
  const tilt = new THREE.Group(); parent.add(tilt); tilt.rotation.z = -0.41; const ball = mesh(new THREE.SphereGeometry(R, 96, 64), toon(0xffffff, { map }), tilt, 0, 0, 0, false); return { tilt, ball };
}
