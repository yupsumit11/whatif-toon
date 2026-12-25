// whatif-toon kit: cartoon 3D in the browser. Flat tones (light / middle / shadow), ink lines drawn on every edge,
// one colour family per scene, a rubber-limbed hero. Deterministic: everything is a function of t.
import * as THREE from 'three';
export const W = 1920, H = 1080, SS = Number(new URLSearchParams(location.search).get('ss') || 2);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ap = (t, t0, d) => clamp((t - t0) / d);
export const lerp = (a, b, k) => a + (b - a) * k;
export const sine = x => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
export const eOut = x => 1 - Math.pow(1 - clamp(x), 3);
export const eIn = x => Math.pow(clamp(x), 3);
export const back = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const wob = (t, s = 0) => (Math.sin(t * 7.3 + s) + Math.sin(t * 11.9 + s * 2.1) * 0.6 + Math.sin(t * 17.7 + s * 0.7) * 0.4) / 2;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ---------- scene-wide look: the three tones and the rim ----------
export const U = {
  uShade: { value: new THREE.Color(0.30, 0.36, 0.66) }, uMid: { value: new THREE.Color(0.62, 0.70, 0.92) }, uLit: { value: new THREE.Color(1, 1, 0.97) },
  uRim: { value: new THREE.Color(0.55, 0.7, 1.0) }, uRimK: { value: 0.35 }, uRimDir: { value: V(0.5, 0.6, 0.3).normalize() },
};
const ramp = (() => { const d = new Uint8Array(256 * 4); for (let i = 0; i < 256; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = i; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, 256, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export function toon(color, { map = null, side = THREE.FrontSide, glow = 0, rim = 1 } = {}) {
  const m = new THREE.MeshToonMaterial({ color, map, side, gradientMap: ramp });
  m.userData.glow = { value: glow }; m.userData.rk = { value: rim };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uGlow: m.userData.glow, uRk: m.userData.rk });
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uShade, uMid, uLit, uRim, uRimDir; uniform float uRimK, uGlow, uRk;\nvoid main() {')
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `
      vec3 dd = reflectedLight.directDiffuse, dc = max(diffuseColor.rgb, vec3(1e-3));
      float L = max(max(dd.r / dc.r, dd.g / dc.g), dd.b / dc.b);
      float fw = max(fwidth(L), 0.004);
      vec3 tone = mix(uShade, uMid, smoothstep(0.40 - fw, 0.40 + fw, L)); tone = mix(tone, uLit, smoothstep(0.66 - fw, 0.66 + fw, L));
      float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      float rimB = smoothstep(0.60, 0.64, fr * (0.55 + 0.6 * saturate(dot(normal, uRimDir))));
      vec3 outgoingLight = mix(diffuseColor.rgb * tone, diffuseColor.rgb, uGlow) + uRim * uRimK * uRk * rimB * (1.0 - uGlow);`);
  };
  m.customProgramCacheKey = () => 'whatif-toon';
  return m;
}
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });

// ---------- renderer: colour pass + id/normal/depth pass + ink ----------
export function setup({ ink = 0x10142e, lw = 2.1, refD = 9 } = {}) {
  const out = document.getElementById('out'), ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W * SS, H * SS, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const mk = near => new THREE.WebGLRenderTarget(W * SS, H * SS, { type: THREE.HalfFloatType, minFilter: near ? THREE.NearestFilter : THREE.LinearFilter, magFilter: near ? THREE.NearestFilter : THREE.LinearFilter });
  const rtC = mk(false), rtI = mk(true);
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(34, W / H, 0.05, 600);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { tC: { value: rtC.texture }, tI: { value: rtI.texture }, px: { value: new THREE.Vector2(1 / (W * SS), 1 / (H * SS)) }, lw: { value: lw * SS }, refD: { value: refD },
      ink: { value: new THREE.Color(ink) }, fogC: { value: new THREE.Color(0) }, fogK: { value: 0 }, sat: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tC, tI; uniform vec2 px; uniform float lw, refD, fogK, sat; uniform vec3 ink, fogC;
      vec3 N(vec2 e){ return vec3(e, sqrt(max(0., 1. - dot(e, e)))); }
      float iz(vec4 s){ return s.b == 0. ? 0. : 1. / s.a; }
      void main(){
        vec4 c = texture2D(tI, vUv); float near = iz(c);
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; near = max(near, iz(texture2D(tI, vUv + vec2(cos(a), sin(a)) * lw * px))); }
        float r = lw * clamp(sqrt(refD * near), 0.42, 1.25), e = 0.;
        float ic = iz(c); vec3 nc = N(c.rg);
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.3927 + 0.19, q = (i % 2 == 0) ? 1. : 0.55; vec2 d = vec2(cos(a), sin(a)) * r * q * px;
          vec4 A = texture2D(tI, vUv + d), B = texture2D(tI, vUv - d);
          float w = 0.; w += abs(A.b - c.b) > 0.5 ? 1. : 0.; w += abs(B.b - c.b) > 0.5 ? 1. : 0.;
          if (w < 0.5 && c.b > 0.5) { float dd = abs(iz(A) + iz(B) - 2. * ic) / ic; if (dd > 0.05) w = 1.; else if (dot(N(A.rg), N(B.rg)) < 0.35) w = 0.8; }
          e += w;
        }
        e = smoothstep(0.04, 0.34, e / 16.);
        vec3 col = texture2D(tC, vUv).rgb;
        float fa = near > 0. ? 1. - exp(-fogK * fogK / (near * near)) : 0.;
        col = mix(col, mix(ink, fogC * 0.55, fa), e * mix(1., 0.55, fa));
        float g = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(vec3(g), col, sat);
        col = clamp(col, 0., 1.); col = mix(col * 12.92, 1.055 * pow(col, vec3(1. / 2.4)) - 0.055, step(0.0031308, col));
        gl_FragColor = vec4(col, 1.);
      }` }));
  quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const K = { out, ctx, renderer, scene, camera, gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?', post: quad.material.uniforms };
  let nid = 1;
  const idProto = { side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN; varying float vD; uniform float id; void main(){ vec3 n = normalize(vN); if (n.z < 0.) n = -n; gl_FragColor = vec4(n.xy, id, vD); }' };
  K.render = () => {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    const ms = []; scene.traverseVisible(o => { if (o.isMesh) ms.push(o); });
    camera.layers.enable(1); renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(rtC); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera);
    camera.layers.disable(1);
    for (const m of ms) { if (m.layers.mask === 2) continue; if (!m.userData.idm) { m.userData.idm = new THREE.ShaderMaterial({ ...idProto, uniforms: { id: { value: m.userData.id || (m.userData.id = nid++) } } }); } m.userData.cm = m.material; m.material = m.userData.idm; }
    const f = scene.fog; scene.fog = null;
    renderer.setRenderTarget(rtI); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    scene.fog = f; for (const m of ms) if (m.userData.cm) { m.material = m.userData.cm; m.userData.cm = null; }
    if (f) { K.post.fogC.value.copy(f.color); K.post.fogK.value = f.density; } else K.post.fogK.value = 0;
    renderer.setRenderTarget(null); renderer.render(qs, qc);
    ctx.drawImage(renderer.domElement, 0, 0, W, H);
  };
  return K;
}
export const noInk = m => { m.layers.set(1); return m; };
export function mesh(geo, mat, parent, x = 0, y = 0, z = 0, sh = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = sh; if (parent) parent.add(m); return m; }
export function sun(scene, color, dir, span = 14, target = V(0, 0, 0)) {
  const l = new THREE.DirectionalLight(color, Math.PI); l.position.copy(target).addScaledVector(dir.clone().normalize(), 40); l.target.position.copy(target); l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048); const c = l.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 90; l.shadow.normalBias = 0.03; l.shadow.bias = -0.0006; l.shadow.radius = 1.2;
  scene.add(l, l.target); return l;
}
export function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }

// ---------- a tube that follows any curve (rope, arms, legs, nightcap) ----------
export class Tube {
  constructor(n, m, mat, parent, { vRep = 1, sh = true } = {}) {
    this.n = n; this.m = m; const g = new THREE.BufferGeometry(), N = (n + 1) * (m + 1);
    this.p = new Float32Array(N * 3); this.nn = new Float32Array(N * 3); const uv = new Float32Array(N * 2), idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; uv[k * 2] = j / m; uv[k * 2 + 1] = i / n * vRep; if (i < n && j < m) { const a = k, b = k + 1, c = k + m + 1, d = c + 1; idx.push(a, b, c, b, d, c); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = sh; this.mesh.frustumCulled = false; if (parent) parent.add(this.mesh);
  }
  set(curve, rad, up = V(0.13, 0.21, 0.97)) {
    const { n, m, p, nn } = this, T = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0); let nrm = null, prev = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, c = curve(u), c0 = curve(Math.max(0, u - 0.5 / n)), c1 = curve(Math.min(1, u + 0.5 / n)); T.subVectors(c1, c0).normalize();
      if (!nrm) nrm = up.clone(); nrm.addScaledVector(T, -nrm.dot(T)); if (nrm.lengthSq() < 1e-6) nrm.set(1, 0, 0).addScaledVector(T, -T.x); nrm.normalize(); a.copy(nrm); b.crossVectors(T, a);
      const r = typeof rad === 'function' ? rad(u) : rad, rr = typeof rad === 'function' ? (rad(Math.min(1, u + 0.01)) - rad(Math.max(0, u - 0.01))) : 0;
      for (let j = 0; j <= m; j++) { const th = j / m * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th), k = (i * (m + 1) + j) * 3;
        const nx = a.x * cs + b.x * sn, ny = a.y * cs + b.y * sn, nz = a.z * cs + b.z * sn;
        p[k] = c.x + nx * r; p[k + 1] = c.y + ny * r; p[k + 2] = c.z + nz * r; nn[k] = nx; nn[k + 1] = ny; nn[k + 2] = nz; }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
export const bez = (a, b, c) => u => V((1 - u) ** 2 * a.x + 2 * u * (1 - u) * b.x + u * u * c.x, (1 - u) ** 2 * a.y + 2 * u * (1 - u) * b.y + u * u * c.y, (1 - u) ** 2 * a.z + 2 * u * (1 - u) * b.z + u * u * c.z);
export const spline = pts => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return u => c.getPoint(clamp(u)); };

// ---------- face: 2D shapes pressed onto the head, rebuilt every frame ----------
const HH = 1.20;                                              // head height (before scale)
export const headR = y => { const u = clamp(y / HH, 0, 1), d = u < 0.36 ? 0.36 : 0.64; return 0.60 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.36) / d, 2.15)), 1 / 2.0); };
const CAPY = 0.93, CAPR = headR(0.93) + 0.075;
const onHead = (x, y, off) => { const r = headR(y) + off, th = x / 0.58; return [Math.sin(th) * r, y, Math.cos(th) * r]; };
export class Decal {                                          // a filled convex-ish polygon (rings) on the head
  constructor(mat, parent, { n = 32, rings = 4, off = 0.012, ink = true } = {}) {
    Object.assign(this, { n, rings, off }); const g = new THREE.BufferGeometry(), N = 1 + n * rings, idx = [];
    this.p = new Float32Array(N * 3); const nn = new Float32Array(N * 3); for (let i = 0; i < N; i++) nn[i * 3 + 2] = 1;
    for (let j = 0; j < n; j++) { const k = (j + 1) % n; idx.push(0, 1 + j, 1 + k); for (let r = 0; r < rings - 1; r++) { const a = 1 + r * n + j, b = 1 + r * n + k, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; parent.add(this.mesh); if (!ink) noInk(this.mesh);
  }
  set(poly, cx, cy) {                                         // poly(j) -> [x,y] CCW, n points
    const { n, rings, p, off } = this; let q = onHead(cx, cy, off); p.set(q, 0);
    for (let j = 0; j < n; j++) { const [x, y] = poly(j / n); for (let r = 0; r < rings; r++) { const k = (r + 1) / rings; q = onHead(cx + (x - cx) * k, cy + (y - cy) * k, off); p.set(q, (1 + r * n + j) * 3); } }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.visible = true;
  }
}
export class Stroke {                                         // a brush stroke on the head
  constructor(mat, parent, { n = 18, off = 0.02 } = {}) {
    this.n = n; this.off = off; const g = new THREE.BufferGeometry(), idx = []; this.p = new Float32Array((n + 1) * 6); const nn = new Float32Array((n + 1) * 6); for (let i = 0; i < nn.length; i += 3) nn[i + 2] = 1;
    for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(idx);
    mat.side = THREE.DoubleSide; this.mesh = noInk(new THREE.Mesh(g, mat)); this.mesh.frustumCulled = false; parent.add(this.mesh);
  }
  set(f, w) {                                                 // f(u) -> [x,y]; w = width (tapers at both ends)
    for (let i = 0; i <= this.n; i++) { const u = i / this.n, [x, y] = f(u), [x0, y0] = f(Math.max(0, u - 0.02)), [x1, y1] = f(Math.min(1, u + 0.02)); let dx = x1 - x0, dy = y1 - y0; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const h = w / 2 * (0.45 + 0.55 * Math.sqrt(Math.sin(Math.PI * clamp(u, 0.02, 0.98)))); this.p.set(onHead(x + dy * h, y - dx * h, this.off), i * 6); this.p.set(onHead(x - dy * h, y + dx * h, this.off), i * 6 + 3); }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.visible = true;
  }
}

// ---------- puppet: the hero and the townsfolk share one rubber rig ----------
const lathe = (f, h, n = 24, m = 36) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(Math.max(0.0005, f(i / n * h)), i / n * h)); return new THREE.LatheGeometry(pts, m); };
const HEADG = lathe(headR, HH, 40, 48);
export class Puppet {
  constructor(parent, s) {
    this.s = s = { skin: 0x86dfbd, line: 0x14323a, topMat: null, legMat: null, hand: 0xff3040, cuff: 0xffffff, shoe: 0xf3f0ff, legH: 0.42, bodyH: 0.62, bodyR: 0.40, headS: 1, limb: 0.105, cap: true, hair: null, hairStyle: 0, nose: null, armL: 0.78, ...s };
    const root = this.root = new THREE.Group(); parent.add(root); const M = { skin: toon(s.skin), nose: toon(s.nose ?? s.skin), white: toon(0xffffff, { rim: 0 }), dark: flat(new THREE.Color(s.line)), hand: toon(s.hand), cuff: toon(s.cuff), shoe: toon(s.shoe) }; this.M = M;
    this.torso = new THREE.Group(); root.add(this.torso);
    const bodyF = y => { const u = y / s.bodyH; return s.bodyR * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.32) / (u < 0.32 ? 0.42 : 0.86), 2.6)), 1 / 2.2); };
    this.body = mesh(lathe(bodyF, s.bodyH * 1.12, 20, 32), s.topMat, this.torso);
    this.neck = new THREE.Group(); this.torso.add(this.neck); this.head = new THREE.Group(); this.neck.add(this.head); this.head.scale.setScalar(s.headS);
    this.skull = mesh(HEADG, M.skin, this.head);
    this.noseM = mesh(new THREE.SphereGeometry(0.10, 20, 14), M.nose, this.head, 0, 0.385, headR(0.385) + 0.045); this.noseM.scale.set(1.15, 0.95, 0.9);
    for (const sx of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.11, 16, 12), M.skin, this.head, sx * 0.59, 0.45, -0.02); e.scale.set(0.55, 1, 0.8); }
    const toneless = c => { const m = flat(c); return m; };
    this.eye = [-1, 1].map(() => new Decal(toneless(0xffffff), this.head, { off: 0.012 })); this.pup = [-1, 1].map(() => new Decal(M.dark, this.head, { off: 0.02, n: 24, rings: 2, ink: false })); this.gl = [-1, 1].map(() => new Decal(flat(0xffffff), this.head, { off: 0.026, n: 14, rings: 1, ink: false }));
    this.shut = [-1, 1].map(() => [new Stroke(M.dark, this.head), new Stroke(M.dark, this.head)]); this.brow = [-1, 1].map(() => new Stroke(M.dark, this.head, { off: 0.03 }));
    this.mouthO = new Decal(flat(0x5a1230), this.head, { off: 0.012, rings: 5 }); this.tongue = new Decal(flat(0xff7d92), this.head, { off: 0.018, n: 24, rings: 3, ink: false }); this.teeth = new Decal(flat(0xffffff), this.head, { off: 0.02, n: 24, rings: 2, ink: false }); this.mouthL = new Stroke(M.dark, this.head);
    if (s.blush) this.bl = [-1, 1].map(() => new Decal(flat(s.blush, { transparent: true, opacity: 0.55 }), this.head, { off: 0.008, n: 24, rings: 2, ink: false }));
    this.arm = [0, 1].map(() => new Tube(14, 12, s.topMat, root)); this.leg = [0, 1].map(() => new Tube(12, 12, s.legMat || s.topMat, root));
    this.handM = [toon(s.hand), toon(s.hand)]; this.cuff = [];                                       // each hand has its own colour, so one mitten can be given away
    this.hand = [0, 1].map(i => { const g = new THREE.Group(); root.add(g); const pm = mesh(new THREE.SphereGeometry(0.15, 22, 16), this.handM[i], g); pm.scale.set(0.95, 1.12, 0.82); const th = mesh(new THREE.SphereGeometry(0.075, 14, 10), this.handM[i], g, (i ? -1 : 1) * 0.115, 0.03, 0.05); th.scale.set(0.8, 1.35, 0.85); th.userData.id = pm.userData.id; const c = mesh(new THREE.TorusGeometry(0.105, 0.045, 10, 22), M.cuff, g, 0, -0.14, 0); c.rotation.x = Math.PI / 2; this.cuff.push(c); return g; });
    this.foot = [0, 1].map(() => { const f = mesh(new THREE.SphereGeometry(0.17, 22, 14), M.shoe, root); f.scale.set(0.82, 0.62, 1.3); return f; });
    if (s.cap) {
      this.capT = new Tube(34, 28, s.capMat, this.head); this.brim = mesh(new THREE.TorusGeometry(CAPR, 0.085, 14, 44), toon(0xffffff), this.head, 0, CAPY, 0); this.brim.rotation.x = Math.PI / 2;
      this.pom = mesh(new THREE.IcosahedronGeometry(0.15, 2), toon(0xffffff), this.head); const q = this.pom.geometry.attributes.position, rd = rng(5); const seen = {}; for (let i = 0; i < q.count; i++) { const key = [q.getX(i), q.getY(i), q.getZ(i)].map(v => v.toFixed(3)).join(); const k = seen[key] ??= 0.9 + rd() * 0.24; q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); }
    } else if (s.hair != null) {
      const hm = toon(s.hair), st = s.hairStyle;
      if (st !== 3) { const g = lathe(y => (y > HH - 0.60 ? headR(HH - 0.002) : headR(0.60 + y)) + 0.05 * Math.min(1, (HH + 0.03 - 0.60 - y) / 0.06), HH - 0.60 + 0.03, 22, 40); const h = mesh(g, hm, this.head, 0, 0.60, 0); h.rotation.x = -0.30; h.position.z = -0.10; h.position.y = 0.62; }
      if (st === 1) mesh(new THREE.SphereGeometry(0.2, 18, 14), hm, this.head, 0, 1.30, -0.16);
      if (st === 2) for (const sx of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(0.22, 18, 14), hm, this.head, sx * 0.5, 0.42, -0.16); m.scale.set(0.8, 1.5, 0.9); }
      if (s.glasses) for (const sx of [-1, 1]) { const y = 0.585, r = headR(y) + 0.045, th = sx * 0.21 / 0.58; const m = mesh(new THREE.TorusGeometry(0.185, 0.02, 10, 32), toon(s.glasses), this.head, Math.sin(th) * r, y, Math.cos(th) * r); m.rotation.y = th; }
      if (st === 3) for (const sx of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(0.17, 18, 14), hm, this.head, sx * 0.52, 0.6, -0.12); m.scale.set(0.6, 1, 1); }
    }
    this.pose({});
  }
  // every number is in the puppet's own space: feet on y = 0, facing +z
  pose({ lean = 0, twist = 0, side = 0, crouch = 0, squash = 0, hands = [[-0.62, 0.55, 0.15], [0.62, 0.55, 0.15]], handRot = [[0, 0, 0], [0, 0, 0]], elbow = [[-0.5, -0.4, -0.3], [0.5, -0.4, -0.3]], feet = [[-0.2, 0, 0], [0.2, 0, 0]], footRot = [0, 0], knee = [0, 0.2, 0.5],
    nod = 0, turn = 0, tilt = 0, eyes = 0.72, look = [0, 0], squeeze = 0, brow = [0, 0], mouth = {}, cap = [0.28, -0.05, -0.30], capUp = 0, noseS = 1, eyeS = 1, pupS = 1, hip = 0 } = {}) {
    const s = this.s, hipY = s.legH * (1 - crouch * 0.55) + hip;
    this.torso.position.set(0, hipY, 0); this.torso.rotation.set(lean, twist, side, 'YXZ'); this.torso.updateMatrix();
    // lean turns around the feet, so move the hips along the arc
    this.torso.position.set(-Math.sin(side) * hipY * 0.6, hipY * Math.cos(lean * 0.8), Math.sin(lean) * hipY * 1.0); this.body.scale.set(1 + squash * 0.35, 1 - squash * 0.3, 1 + squash * 0.35);
    this.neck.position.y = s.bodyH * (0.86 - squash * 0.25); this.neck.rotation.set(nod, turn, tilt, 'YXZ'); this.head.position.y = -0.03;
    this.head.scale.set(s.headS * (1 + squash * 0.12), s.headS * (1 - squash * 0.14), s.headS * (1 + squash * 0.12));
    this.torso.updateMatrix();
    const sh = [-1, 1].map(k => V(k * s.bodyR * 0.58, s.bodyH * 0.70, 0).applyMatrix4(this.torso.matrix)), hp = [-1, 1].map(k => V(k * s.bodyR * 0.45, 0.06, 0).applyMatrix4(this.torso.matrix));
    for (let i = 0; i < 2; i++) {
      const h = V(...hands[i]), d = h.clone().sub(sh[i]), len = d.length(), slack = Math.sqrt(Math.max(0, s.armL ** 2 - len * len)) * 0.75, e = V(...elbow[i]).normalize();
      const mid = sh[i].clone().lerp(h, 0.5).addScaledVector(e, slack + 0.02), wrist = h.clone().sub(d.clone().normalize().multiplyScalar(0.10));
      this.arm[i].set(bez(sh[i], mid, wrist), u => s.limb * (1.12 - 0.12 * u));
      this.hand[i].position.copy(h); const aim = h.clone().sub(mid).normalize(); this.hand[i].quaternion.setFromUnitVectors(V(0, 1, 0), aim); this.hand[i].rotateY(handRot[i][1]); this.hand[i].rotateX(handRot[i][0]); this.hand[i].rotateZ(handRot[i][2]);
      const f = V(feet[i][0], feet[i][1] + 0.1, feet[i][2]), dl = f.distanceTo(hp[i]), sl = Math.sqrt(Math.max(0, (s.legH * 1.15) ** 2 - dl * dl)) * 0.7;
      this.leg[i].set(bez(hp[i], hp[i].clone().lerp(f, 0.5).addScaledVector(V(...knee).normalize(), sl), f), s.limb * 1.12);
      this.foot[i].position.set(f.x, f.y, f.z + 0.07 * Math.cos(footRot[i])); this.foot[i].rotation.x = footRot[i];
    }
    this.face({ eyes, look, squeeze, brow, mouth, noseS, eyeS, pupS });
    if (this.capT) {
      const c = cap, y0 = CAPY - 0.02, tip = V(c[0] * 2.15, y0 + 0.12 + capUp * 1.05 + c[1], c[2] * 1.7), pts = [V(0, y0, 0), V(c[0] * 0.03, y0 + 0.22, c[2] * 0.03), V(c[0] * 0.40, y0 + 0.50 + capUp * 0.08, c[2] * 0.35), V(c[0] * 1.05, y0 + 0.62 + capUp * 0.36, c[2] * 0.85), V(c[0] * 1.72, y0 + 0.46 + capUp * 0.72 + c[1] * 0.45, c[2] * 1.35), tip];
      this.capT.set(spline(pts), u => lerp(CAPR + 0.012, 0.05, Math.pow(u, 0.78)), V(1, 0, 0)); this.pom.position.copy(tip).add(V(c[0] * 0.10, -0.08 + capUp * 0.12, c[2] * 0.10));
    }
  }
  face({ eyes, look, squeeze, brow, mouth, noseS, eyeS, pupS }) {
    const ex = 0.200, ey = 0.585, rx = 0.142 * eyeS, ry = 0.178 * eyeS; const o = typeof eyes === 'number' ? [eyes, eyes] : eyes;
    this.noseM.scale.set(1.15 * noseS, 0.95 * noseS, 0.9 * noseS);
    [-1, 1].forEach((k, i) => {
      const open = o[i] > 0.07 && squeeze < 0.5, cx = k * ex, lid = ey - ry + 2 * ry * clamp(o[i]);
      this.eye[i].mesh.visible = this.pup[i].mesh.visible = this.gl[i].mesh.visible = open; this.shut[i].forEach(q => q.mesh.visible = false);
      const cl = ([x, y]) => [x, Math.min(y, lid + 0.02 * (x - cx) * k * -3)];
      if (open) {
        this.eye[i].set(u => cl([cx + Math.cos(u * 6.2832) * rx, ey + Math.sin(u * 6.2832) * ry]), cx, Math.min(ey, lid - ry * 0.15));
        const pr = 0.066 * pupS * eyeS, px = cx + look[0] * (rx - pr - 0.01), py0 = Math.min(ey + look[1] * (ry - pr - 0.01), lid - pr * 0.35), py = Math.max(py0, ey - ry + pr * 0.9);
        this.pup[i].set(u => cl([px + Math.cos(u * 6.2832) * pr, py + Math.sin(u * 6.2832) * pr * 1.12]), px, Math.min(py, lid - 0.012));
        const gy = py + pr * 0.42; this.gl[i].mesh.visible = gy + 0.02 < lid; if (this.gl[i].mesh.visible) this.gl[i].set(u => [px + pr * 0.32 + Math.cos(u * 6.2832) * pr * 0.3, gy + Math.sin(u * 6.2832) * pr * 0.3], px + pr * 0.32, gy);
      } else if (squeeze >= 0.5) {                            // ">" "<" eyes
        const a = 0.12 * eyeS; this.shut[i][0].set(u => [cx + k * a * (1 - 2 * u) , ey + 0.085 * (1 - u)], 0.05); this.shut[i][1].set(u => [cx + k * a * (1 - 2 * u), ey - 0.085 * (1 - u)], 0.05);
      } else this.shut[i][0].set(u => [cx + (u - 0.5) * rx * 1.9, ey - 0.05 - Math.sin(u * Math.PI) * 0.05], 0.04);
      const by = ey + ry + 0.045 + brow[0] * 0.08, an = brow[1] * k; this.brow[i].set(u => [cx + (u - 0.5) * 0.24, by + (u - 0.5) * 0.24 * an + Math.sin(u * Math.PI) * 0.025], 0.052);
      if (this.bl) this.bl[i].set(u => [k * 0.40 + Math.cos(u * 6.2832) * 0.085, 0.36 + Math.sin(u * 6.2832) * 0.055], k * 0.40, 0.36);
    });
    const { w = 0.16, open = 0, smile = 0.3, x = 0, y = 0.20, teeth = 0, tongue = 1, wav = 0 } = mouth, big = open > 0.02;
    this.mouthO.mesh.visible = this.tongue.mesh.visible = big; this.teeth.mesh.visible = big && teeth > 0; this.mouthL.mesh.visible = !big;
    if (big) {
      const sh = u => { const a = u * 6.2832, c = Math.cos(a), s = Math.sin(a); return [x + c * w * (1 - 0.08 * Math.max(0, s)), y + s * open * (s > 0 ? 0.62 - 0.3 * smile : 1.0) - smile * 0.05 * (1 - c * c) + smile * 0.02]; };
      this.mouthO.set(sh, x, y - open * 0.1); this.tongue.mesh.visible = tongue > 0; if (tongue) this.tongue.set(u => { const a = u * 6.2832; return [x + Math.cos(a) * w * 0.58, Math.max(y - open * 0.97 - smile * 0.045, y - open * 0.72 + Math.sin(a) * open * 0.30)]; }, x, y - open * 0.72);
      if (teeth) this.teeth.set(u => { const [a, b] = sh(u); return [x + (a - x) * 0.9, Math.max(b - open * 0.05, y + open * (0.62 - 0.3 * smile) - teeth * open)]; }, x, y + open * 0.3);
    } else this.mouthL.set(u => [x + (u - 0.5) * 2 * w, y - Math.sin(u * Math.PI) * smile * 0.10 + (wav ? Math.sin(u * 9.42) * 0.02 * wav : 0)], wav ? 0.03 : 0.036);
  }
}

// ---------- 2D overlay ----------
export function screenPos(v, camera) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; }
export function glow(ctx, x, y, r, rgb, a) { if (a <= 0) return; ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.45, `rgba(${rgb},${a * 0.42})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
export function vignette(ctx, a = 0.45, rgb = '6,8,30') { const v = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.5, W / 2, H / 2, H * 1.08); v.addColorStop(0, `rgba(${rgb},0)`); v.addColorStop(1, `rgba(${rgb},${a})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
export function speedLines(ctx, cx, cy, seed, { n = 90, r0 = 420, a = 0.9, color = '255,255,255', w = 26 } = {}) {
  const r = rng(seed * 977 + 13); ctx.save(); ctx.fillStyle = `rgba(${color},${a})`;
  for (let i = 0; i < n; i++) { const th = (i + r()) / n * Math.PI * 2, i0 = r0 * (0.8 + r() * 0.8), ww = (0.3 + r()) * w; const c = Math.cos(th), s = Math.sin(th); ctx.beginPath(); ctx.moveTo(cx + c * i0, cy + s * i0); ctx.lineTo(cx + c * 2400 - s * ww * 3, cy + s * 2400 + c * ww * 3); ctx.lineTo(cx + c * 2400 + s * ww * 3, cy + s * 2400 - c * ww * 3); ctx.fill(); }
  ctx.restore();
}
export function shout(ctx, text, x, y, size, { rot = 0, k = 1, fill = '#fff', edge = '#10142e', skew = -0.14, lw = 0.16, a = 1, align = 'center' } = {}) {
  if (k <= 0 || a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.transform(1, 0, skew, 1, 0, 0); ctx.scale(k, k); ctx.font = `900 ${size}px Inter`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.strokeStyle = edge; ctx.lineWidth = size * lw * 2; ctx.strokeText(text, size * 0.03, size * 0.06); ctx.lineWidth = size * lw * 1.6; ctx.strokeText(text, 0, 0); ctx.fillStyle = fill; ctx.fillText(text, 0, 0); ctx.restore();
}
export function expose(K, DURATION, renderAt) {
  window.OPENER = { ready: false, DURATION, gpu: K.gpu, seekFrame: async t => { renderAt(t); } }; window.grab = q => K.out.toDataURL('image/jpeg', q);
  Promise.all(['800 40px Inter', '900 40px Inter'].map(f => document.fonts.load(f))).then(() => document.fonts.ready).then(() => { renderAt(0); window.OPENER.ready = true; }).catch(e => console.error('[page] init', e.message, e.stack));
}
