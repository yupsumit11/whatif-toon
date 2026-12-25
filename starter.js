// The smallest complete scene: 6 seconds, one hero, one slow windup, one hit. Copy this file to start your film.
import * as THREE from 'three';
import * as T from './toon.js';
import * as Wd from './world.js';
const { V, toon, mesh, ap, sine, eOut, back, lerp, U, W, H } = T;

const DURATION = 6;
const S = { look: 1.0, windup: 2.0, hit: 3.6, rest: 4.6 };        // in a real film these come from the narration's word times
const K = T.setup(), { scene, camera, ctx } = K;

// ---------- 1. one main colour per scene: sky + the three light tones ----------
const sky = Wd.sky(scene);
sky.u.lo.value.set(0xffc58f); sky.u.mid.value.set(0xe07fa6); sky.u.hi.value.set(0x6d4bb0);
U.uShade.value.setRGB(0.52, 0.30, 0.56);                          // colour multiplied into the shadows
U.uMid.value.setRGB(0.86, 0.66, 0.84);
U.uLit.value.setRGB(1.0, 0.97, 0.92);
U.uRimK.value = 0.35;                                             // strength of the rim light
const key = T.sun(scene, 0xffffff, V(-0.5, 0.8, 0.7), 9);         // colour, direction, half-width of the shadow area

// ---------- 2. the hero: DESIGN YOUR OWN. This one is only a placeholder ----------
const hero = new T.Puppet(scene, {
  skin: 0xffd257, nose: 0xf0a53a, hand: 0xffffff, cuff: 0xffd257, shoe: 0x3b3f8f, blush: 0xff8d7a,
  topMat: toon(0x3fb7a7), legMat: toon(0x2f5f9e),
  cap: false, hair: 0x5a3b8f, hairStyle: 1,                       // cap: true + capMat gives a nightcap; hairStyle 0-3; glasses: 0x333333
  headS: 1.05, bodyR: 0.40, bodyH: 0.62, legH: 0.42, armL: 0.78,
});

// ---------- 3. the world ----------
const ground = mesh(new THREE.PlaneGeometry(120, 120), toon(0x8f6fd0, { rim: 0 }), scene); ground.rotation.x = -Math.PI / 2;
[[-12, 5], [-6.4, 6.2], [-0.8, 4.8], [4.8, 5.8], [10.4, 5]].forEach(([x, h], i) => Wd.house(scene, x, -15, { w: 5, h, d: 5, seed: i + 2, lit: 0.6 }));
Wd.lamp(scene, 3.6, -4.5);

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0); sky.at(t, camera);
  // slow windup (1.6 s), hit in 2 frames, hold, settle
  const wind = sine(ap(t, S.windup, S.hit - S.windup)), hit = t >= S.hit, after = back(ap(t, S.hit, 0.35)), calm = sine(ap(t, S.rest, 0.8));
  const breathe = 0.02 * Math.sin(t * 2.6), blink = t % 2.7 > 2.58 ? 0 : 1, up = hit ? after * (1 - calm) : 0;
  hero.root.position.set(0, 0, 0); hero.root.rotation.y = 0.25;
  hero.pose({
    crouch: hit ? 0.1 * (1 - up) : 0.7 * wind, squash: breathe + (hit ? -0.12 * up : 0.35 * wind), lean: hit ? -0.10 * up : 0.22 * wind, tilt: 0.05 * Math.sin(t * 1.3),
    hands: [[-0.62 - 0.22 * up, lerp(0.55 - 0.25 * wind * !hit, 1.55, up), 0.18], [0.62 + 0.22 * up, lerp(0.55 - 0.25 * wind * !hit, 1.55, up), 0.18]],   // [left, right] in the hero's own space
    feet: [[-0.2, 0, 0], [0.2, 0, 0]], eyes: hit ? 1 : 0.78 * blink, look: t < S.look ? [0, 0] : [0.5 * (1 - wind), 0.4 - 0.9 * wind], pupS: hit ? 0.75 : 1,
    brow: [hit ? 0.8 : -0.4 * wind, hit ? -0.4 : 0.6 * wind], mouth: hit && !calm ? { open: 0.17, w: 0.17, smile: 0.8, teeth: 0.2 } : { w: 0.13, smile: lerp(0.5, -0.4, wind * !hit) },
  });
  key.position.set(-20, 32, 28); key.target.position.set(0, 0, 0);
  const push = sine(ap(t, 0, DURATION)), shake = hit ? 0.05 * Math.exp(-(t - S.hit) * 7) : 0;
  camera.fov = 34; camera.position.set(0.9 - 0.4 * push + shake * T.wob(t * 9), 1.1, lerp(7.4, 6.3, push)); camera.lookAt(0.1, 1.55 + shake * T.wob(t * 8, 3), 0); camera.updateProjectionMatrix();

  K.render();                                                     // 3D + ink; then draw 2D on top
  if (hit && t < S.rest) T.speedLines(ctx, W / 2, H * 0.55, Math.floor(t * 7.5), { n: 70, r0: 620, a: 0.6 });
  if (hit) T.shout(ctx, 'TA-DA!', W * 0.5, 165, 180, { rot: -0.05, k: back(ap(t, S.hit, 0.22)) * (1 - calm), fill: '#ffe27a' });
  T.vignette(ctx, 0.3, '50,20,80');
}

window.CUES = [['riser', S.windup, 0.4, { dur: S.hit - S.windup }], ['boom', S.hit, 0.6], ['ding', S.hit + 0.02, 0.4, { f0: 990 }]];   // sound effects for tools/mix.py
window.DURATION = DURATION; T.expose(K, DURATION, render);
