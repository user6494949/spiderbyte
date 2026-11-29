import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { buildCity, HALF, N } from './city2.js';
import { loadAll, LIB, makeDon, cloneChar, prepStatic } from './loader.js';
import { Poses } from './anim.js';
import { createCinema } from './cinema.js';
import { createChase } from './chase.js';
import { createAudio } from './audio.js';
import { createStory, CHAPTER } from './story.js';
import { createPhone } from './phone.js';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------- settings & quality ----------------
const DEFAULTS = { quality: 'auto', voices: true, music: .45, sfx: .8, voice: 1, invertY: false, timeMode: 'auto', weather: 'auto', subs: 'm' };
let settings = { ...DEFAULTS };
try { Object.assign(settings, JSON.parse(localStorage.getItem('spiderbyte.settings') || '{}')); } catch {}
const saveSettings = () => { try { localStorage.setItem('spiderbyte.settings', JSON.stringify(settings)); } catch {} };
const isNeo = /Macintosh/.test(navigator.userAgent) && (navigator.deviceMemory || 8) <= 8;
const touch = matchMedia('(pointer:coarse)').matches;
const PRESETS = {
  neo: { name: 'MacBook Neo', lod: 170, pr: 1, shadow: 1024, bloom: 0, traffic: .6, peds: 8, env: .9 },
  low: { name: 'Low', lod: 130, pr: .75, shadow: 0, bloom: 0, traffic: .4, peds: 5, env: .6 },
  balanced: { name: 'Balanced', lod: 260, pr: 1.25, shadow: 2048, bloom: .8, traffic: .9, peds: 12, env: 1 },
  high: { name: 'High', lod: 420, pr: 2, shadow: 4096, bloom: 1, traffic: 1, peds: 18, env: 1.2 },
};
const qKey = settings.quality === 'auto' ? (isNeo ? 'neo' : touch ? 'low' : 'balanced') : settings.quality;
const Q = PRESETS[qKey];

// ---------------- renderer / scene ----------------
const renderer = new THREE.WebGLRenderer({ antialias: Q.pr < 1.5, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
renderer.shadowMap.enabled = Q.shadow > 0; renderer.shadowMap.type = Q.shadow >= 2048 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
document.body.prepend(renderer.domElement); renderer.domElement.id = 'view';
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9fb0c4, .0022);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .1, 3000);

const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
const skyU = sky.material.uniforms; skyU.turbidity.value = 6; skyU.rayleigh.value = 1.6; skyU.mieCoefficient.value = .005; skyU.mieDirectionalG.value = .82;
const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(1000); envScene.add(envSky);
const pmrem = new THREE.PMREMGenerator(renderer);
const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.castShadow = Q.shadow > 0;
if (Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); const s = sun.shadow.camera; s.left = s.bottom = -90; s.right = s.top = 90; s.near = 1; s.far = 600; sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; }
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x3a3128, .6); scene.add(hemi);
const moon = new THREE.DirectionalLight(0x8fa8ff, 0); moon.position.set(200, 300, -100); scene.add(moon);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .55 * Q.bloom, .5, .82);
if (Q.bloom) composer.addPass(bloom);
const bokeh = new BokehPass(scene, camera, { focus: 5, aperture: .0008, maxblur: .006 }); bokeh.enabled = false; if (Q.bloom) composer.addPass(bokeh);
composer.addPass(new OutputPass());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------------- assets ----------------
const ASSETS = { donSuit: 'assets/Don_suit.glb', okafor: 'assets/c/Ms_Okafor.glb', theo: 'assets/c/Theo.glb', kieran: 'assets/c/Kieran.glb', mum: 'assets/c/Mum.glb', lina: 'assets/c/Lina.glb',
  npc0: 'assets/c/NPC_00.glb', npc1: 'assets/c/NPC_01.glb', npc2: 'assets/c/NPC_02.glb', npc3: 'assets/c/NPC_03.glb', npc4: 'assets/c/NPC_04.glb', npc5: 'assets/c/NPC_05.glb' };
for (const b of ['terrace', 'council_tower', 'corner_shop', 'pub', 'office', 'warehouse', 'okafor_lab', 'glass_spire', 'deco_meridian', 'twist_lattice', 'slab_exchange', 'brutal_kestrel']) ASSETS[b] = `assets/b/${b}.glb`;
for (const p of ['MarketStall', 'Lockup_Shutter', 'BelishaBeacon', 'Bus_DoubleDecker', 'Car_Hatchback', 'cab_hq', 'Drone_Glitch', 'Drone_Warden', 'HarborKey', 'pearphone',
  'ph_street_lamp_01', 'ph_painted_wooden_bench', 'ph_metal_trash_can', 'ph_utility_box_01', 'ph_planter_box_01', 'ph_trashbag', 'ph_wheelchair_01']) ASSETS[p] = `assets/p/${p}.glb`;
await loadAll(ASSETS, (f, k) => { const b = document.getElementById('loadBar'); if (b) b.style.width = (f * 100) + '%'; const l = document.getElementById('loadLabel'); if (l) l.textContent = `Loading New Harbor… ${Math.round(f * 100)}%`; });
document.body.classList.add('loaded');
// ---------------- world ----------------
const city = buildCity(scene, Q);
const don = makeDon(); scene.add(don.root);
const cinema = createCinema({ scene, camera, bokeh: Q.bloom ? bokeh : null });
const chase = createChase({ scene, cloneChar, city, toast: t => toast(t), audio: { get fx() { return audio.fx; } }, burst: (p, c, n, sz) => burst(p, c, n, sz) });
let chaseInfo = null;
const audio = createAudio(settings);

// rope (byte-line)
const ropeMat = new THREE.MeshBasicMaterial({ color: 0x9ffff5 });
const rope = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 6, 1, true), ropeMat); rope.visible = false; scene.add(rope);
const ropeGlow = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x2ee6d6, transparent: true, opacity: .14, depthWrite: false }));
rope.add(ropeGlow);
function placeRope(a, b) { const d = b.clone().sub(a), L = d.length(); rope.position.copy(a).addScaledVector(d, .5); rope.scale.set(1, L, 1); rope.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }

// rain
const RAIN = 5000;
const rainGeo = new THREE.BufferGeometry(); const rp = new Float32Array(RAIN * 6);
rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaabbd0, transparent: true, opacity: .35 })); rainMesh.frustumCulled = false; scene.add(rainMesh);
const rainSeed = Array.from({ length: RAIN }, () => [R(-60, 60), R(0, 80), R(-60, 60)]);

// data shards
const shards = [];
const shardMat = new THREE.MeshStandardMaterial({ color: 0x0b2a2a, emissive: 0x2ee6d6, emissiveIntensity: 2.5, metalness: .5, roughness: .2 });
for (let i = 0; i < 30; i++) {
  const b = city.buildings[(Math.random() * city.buildings.length) | 0];
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(.7), shardMat); m.position.set(b.cx, b.h + 1.6, b.cz); scene.add(m); shards.push(m);
}

// ---------------- player ----------------
const ledgeB = city.buildings.filter(b => b.kind === 'tower').sort((a, b) => Math.hypot(a.cx, a.cz - HALF * .45) - Math.hypot(b.cx, b.cz - HALF * .45))[0] || city.buildings[0];
// the record nearest the start may be a lower setback band: sit on the roof (tallest band) of that tower instead
const ledgeTop = city.buildings.filter(b => b.kind === 'tower' && Math.hypot(b.cx - ledgeB.cx, b.cz - ledgeB.cz) < 18).sort((a, b) => b.h - a.h)[0] || ledgeB;
const LEDGE = V(ledgeTop.cx, ledgeTop.h, ledgeTop.minZ + .6);
const P = { pos: LEDGE.clone(), vel: V(), ground: true, wall: null, swing: null, zip: null, lunge: null, jumps: 0, hp: 100, focus: 0, iframe: 0, dodgeCD: 0,
  atkCD: 0, combo: 0, comboT: 0, comboStep: 0, attack: 0, flip: 0, still: 0, perched: false, safe: LEDGE.clone(), wallCD: 0, yaw: Math.PI };
const stats = { takedowns: 0, maxCombo: 0, shards: 0, start: 0, crimes: 0 };

// ---------------- input ----------------
const K = {}; const act = { swing: false, jump: false, atk: false, zip: false, web: false, dodge: false, use: false, heal: false };
const prev = { ...act };
let yaw = Math.PI, pitch = -.12, locked = false, state = 'title';
const keymap = { ShiftLeft: 'swing', ShiftRight: 'swing', Space: 'jump', KeyF: 'atk', KeyE: 'zip', KeyQ: 'web', KeyC: 'dodge', AltLeft: 'dodge', KeyR: 'heal' };
addEventListener('keydown', e => {
  if (e.code === 'Tab') { e.preventDefault(); if (state === 'play' || state === 'phone') phone.toggle(); return; }
  if (state === 'photo') { photoKey(e); return; }
  if (e.code === 'Enter' && skipLine) skipLine();
  if ((e.code === 'Escape' || e.code === 'Backspace') && (cinema.active || cutMode)) { e.preventDefault(); cinema.skip(); skipLine && skipLine(); return; }
  if (phone.isOpen()) { phone.key(e); return; }
  K[e.code] = true;
  if (keymap[e.code]) { act[keymap[e.code]] = true; if (keymap[e.code] === 'zip') act.use = true; e.preventDefault(); }
  if (e.code === 'KeyM' && state === 'play') don.setMask(!don.masked);
  if (e.code === 'KeyY') phone.answer(true); if (e.code === 'KeyN') phone.answer(false);
});
addEventListener('keyup', e => { K[e.code] = false; if (keymap[e.code]) { act[keymap[e.code]] = false; if (keymap[e.code] === 'zip') act.use = false; } });
const cv = renderer.domElement;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  if (state !== 'play') return;
  if (!locked && !touch) { try { const p = cv.requestPointerLock(); p && p.catch && p.catch(() => {}); } catch {} }
  if (e.button === 0) act.atk = true; if (e.button === 2) act.swing = true;
});
addEventListener('mouseup', e => { if (e.button === 0) act.atk = false; if (e.button === 2) act.swing = false; });
document.addEventListener('pointerlockchange', () => locked = document.pointerLockElement === cv);
let lookT = 0;   // seconds since the player last moved the camera
addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) lookT = 0;
  if (!(state === 'play' || state === 'photo')) return;
  if (locked || e.buttons) { yaw -= e.movementX * .0024; pitch = clamp(pitch - e.movementY * .0021 * (settings.invertY ? -1 : 1), -1.25, 1.0); }
});
// touch controls
const stick = { x: 0, y: 0, id: null }; let drag = null;
if (touch) {
  document.body.classList.add('touch');
  const st = $('stick'), nub = $('nub');
  st.addEventListener('touchstart', e => { stick.id = e.changedTouches[0].identifier; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', e => { for (const t of e.changedTouches) {
    if (t.identifier === stick.id) { const r = st.getBoundingClientRect(); let x = (t.clientX - r.left - 65) / 50, y = (t.clientY - r.top - 65) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
    else if (drag && t.identifier === drag.id) { yaw -= (t.clientX - drag.x) * .005; pitch = clamp(pitch - (t.clientY - drag.y) * .004, -1.25, 1); drag.x = t.clientX; drag.y = t.clientY; } } }, { passive: false });
  addEventListener('touchend', e => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; nub.style.transform = ''; } if (drag && t.identifier === drag.id) drag = null; } });
  cv.addEventListener('touchstart', e => { const t = e.changedTouches[0]; drag = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
  for (const b of document.querySelectorAll('#tbtns button')) { const k = b.dataset.k;
    b.addEventListener('touchstart', e => { e.preventDefault(); if (k === 'phone') { phone.toggle(); return; } act[k] = true; if (k === 'zip') act.use = true; }, { passive: false });
    b.addEventListener('touchend', e => { e.preventDefault(); act[k] = false; if (k === 'zip') act.use = false; }, { passive: false }); }
}

// ---------------- geometry helpers ----------------
const camFwd = (flat) => V(-Math.sin(yaw) * (flat ? 1 : Math.cos(pitch)), flat ? 0 : Math.sin(pitch), -Math.cos(yaw) * (flat ? 1 : Math.cos(pitch))).normalize();
function rayBox(o, d, b, maxT) {
  let t0 = 0, t1 = maxT, n = null;
  const mins = [b.minX, 0, b.minZ], maxs = [b.maxX, b.h, b.maxZ], O = [o.x, o.y, o.z], D = [d.x, d.y, d.z];
  for (let a = 0; a < 3; a++) {
    if (Math.abs(D[a]) < 1e-8) { if (O[a] < mins[a] || O[a] > maxs[a]) return null; continue; }
    let ta = (mins[a] - O[a]) / D[a], tb = (maxs[a] - O[a]) / D[a], s = -1;
    if (ta > tb) { [ta, tb] = [tb, ta]; s = 1; }
    if (ta > t0) { t0 = ta; n = [0, 0, 0]; n[a] = s; }
    t1 = Math.min(t1, tb); if (t0 > t1) return null;
  }
  return n ? { t: t0, n: V(...n) } : null;
}
function raycast(o, d, maxT) {
  let best = null;
  for (const b of city.near(o.x + d.x * maxT / 2, o.z + d.z * maxT / 2, maxT / 2 + 10)) { const h = rayBox(o, d, b, maxT); if (h && (!best || h.t < best.t)) { best = h; best.b = b; } }
  return best;
}
// Anchor choice: sample real building edges ahead (blend of camera and travel direction), alternate hands
// left/right, and keep the arc high. If nothing usable is in reach, the suit fires a 'sky line' so a held
// swing never just drops you. Returns { a, side }.
let lastSide = 1;
function findAnchor() {
  const f = camFwd(true), hv = V(P.vel.x, 0, P.vel.z), hs = hv.length();
  if (hs > 4) f.lerp(hv.normalize(), clamp(hs / 40, .2, .6)).normalize();
  const side = V(f.z, 0, -f.x), want = -lastSide;
  const ideal = P.pos.clone().addScaledVector(f, 26 + Math.min(14, hs * .3)).addScaledVector(side, want * 7).add(V(0, clamp(18 + hs * .15, 16, 30), 0));
  let best = null, bs = 1e9;
  for (const b of city.near(P.pos.x, P.pos.z, 90)) {
    if (b.h < P.pos.y + 8) continue;
    // candidate: the point on this building's top edge ring closest to the ideal spot, at roof height or ideal height
    const y = Math.min(b.h, ideal.y + 6);
    const q = V(clamp(ideal.x, b.minX, b.maxX), y, clamp(ideal.z, b.minZ, b.maxZ));
    if (q.x > b.minX && q.x < b.maxX && q.z > b.minZ && q.z < b.maxZ) {
      const o = [[q.x - b.minX, 'x', b.minX], [b.maxX - q.x, 'x', b.maxX], [q.z - b.minZ, 'z', b.minZ], [b.maxZ - q.z, 'z', b.maxZ]].sort((a, c) => a[0] - c[0]);
      q[o[0][1]] = o[0][2];
    }
    const to = q.clone().sub(P.pos), d = to.length(); if (d < 10 || d > 90 || q.y < P.pos.y + 7) continue;
    const flat = to.clone().setY(0), fwd = flat.dot(f), lat = Math.abs(flat.dot(side)); if (fwd < 8 || lat > fwd * .7) continue;   // only lines ahead, within ~35 degrees
    const sd = Math.sign(to.dot(side)) || 1;
    const score = q.distanceTo(ideal) + lat * 1.2 + (sd === want ? 0 : 5);
    if (score < bs) { bs = score; best = { a: q, side: sd }; }
  }
  if (!best && P.pos.y > 3) best = { a: ideal.clone().add(V(0, 4, 0)), side: want, sky: true };
  if (best) lastSide = best.side;
  return best;
}
function attachSwing(an) {
  const L = an.a.distanceTo(P.pos);
  const d0 = V(P.vel.x, 0, P.vel.z); if (d0.length() < 3) d0.copy(an.a).sub(P.pos).setY(0);
  P.swing = { a: an.a, len: Math.max(9, Math.min(L * .95, an.a.y - 6)), t: 0, side: an.side, dir0: d0.normalize() };
  audio.fx.thwip(); P.wall = null;
}
function releaseSwing() {
  const s = P.swing, sp = P.vel.length(), dir = P.vel.clone().normalize();
  // release on the upswing, past the anchor, for a bigger launch
  const past = P.pos.clone().sub(s.a).setY(0).dot(V(P.vel.x, 0, P.vel.z).normalize()) > 0;
  const good = P.vel.y > 2 && past;
  P.vel.addScaledVector(dir, Math.min(good ? 11 : 6, sp * (good ? .24 : .14)));
  P.vel.y += good ? 9 : 5; P.swing = null; P.flip = good ? 1 : (Math.random() < .25 ? 1 : 0);
  if (good) { P.perfectT = .6; $('speedlines') && $('speedlines').classList.add('boost'); setTimeout(() => $('speedlines') && $('speedlines').classList.remove('boost'), 350); }
}

// ---------------- drones ----------------
const drones = [], bolts = [];
const dBody = new THREE.MeshStandardMaterial({ color: 0x1d2026, metalness: .85, roughness: .3 });
const dTrim = new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: .7, roughness: .4 });
const boltMat = new THREE.MeshBasicMaterial({ color: 0xff5a3a });
const logoTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#e8e8e8'; g.fillRect(14, 28, 42, 8); g.fillRect(72, 28, 42, 8); const t = new THREE.CanvasTexture(c); return t; })();
function makeDroneMesh(scale, warden) {
  const lib = LIB[warden ? 'Drone_Warden' : 'Drone_Glitch'];
  if (lib) { const g = lib.scene.clone(true); prepStatic(g); const holder = new THREE.Group(); g.position.y = -1.5 * (warden ? 2 : 1); holder.add(g); holder.scale.setScalar(scale * (warden ? .55 : .9));
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 2.4 }); const eye = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), eyeM); eye.position.set(0, 0, .62); holder.add(eye);
    let core = null; if (warden) { core = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a10, emissiveIntensity: .3 })); core.position.set(0, -.4, .6); holder.add(core); }
    scene.add(holder); return { g: holder, eyeM, rotors: [], core }; }
  const g = new THREE.Group(), eyeM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveIntensity: 2.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 16), dBody); body.scale.set(1, .62, 1.15); g.add(body);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), eyeM); eye.position.z = .62; g.add(eye);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.5, .25), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true })); logo.position.set(0, .38, 0); logo.rotation.x = -Math.PI / 2; g.add(logo);
  const rotors = [];
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2 + Math.PI / 4, arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, .06, .1), dTrim);
    arm.position.set(Math.cos(ang) * .7, .12, Math.sin(ang) * .7); arm.rotation.y = -ang; g.add(arm);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .02, 16), new THREE.MeshStandardMaterial({ color: 0x777777, transparent: true, opacity: .35 }));
    r.position.set(Math.cos(ang) * 1.2, .2, Math.sin(ang) * 1.2); g.add(r); rotors.push(r);
  }
  let core = null;
  if (warden) { for (const s of [-1, 1]) { const plate = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, 1.1), dTrim); plate.position.set(s * .65, -.05, 0); g.add(plate); }
    core = new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a10, emissiveIntensity: .3 })); core.position.set(0, -.3, .2); g.add(core); }
  g.scale.setScalar(scale); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(g); return { g, eyeM, rotors, core };
}
function spawnDrone(pos, o = {}) {
  const scale = o.warden ? 2.8 : o.courier ? .85 : 1;
  const m = makeDroneMesh(scale, o.warden);
  m.g.position.copy(pos);
  const d = { mesh: m.g, m, pos: m.g.position, vel: V(), hp: o.warden ? 26 : o.courier ? 1 : 3, max: o.warden ? 26 : 3, alive: true, home: pos.clone(), ph: R(0, 6),
    fire: R(1.5, 3), stun: 0, state: (o.courier || o.warden || !o.patrol) ? 'alert' : 'patrol', aware: 0, courier: !!o.courier, warden: !!o.warden, path: o.path, pi: 0, exposed: 0, hit: 0, r: scale,
    ui: document.createElement('div') };
  d.ui.className = 'dui'; $('indicators').appendChild(d.ui);
  drones.push(d); return d;
}
function removeDrone(d, boom) {
  if (!d.alive) return; d.alive = false; scene.remove(d.mesh); d.ui.remove();
  if (boom) { burst(d.pos, 0xff7a3a, d.warden ? 60 : 22, d.warden ? 2 : 1); audio.fx.boom(); shake = Math.max(shake, d.warden ? .8 : .3); }
}
function alertNear(p, r) { for (const d of drones) if (d.alive && d.state !== 'alert' && d.pos.distanceTo(p) < r) { d.state = 'alert'; d.alertT = 2; audio.fx.alert(); } }
function fireBolt(d) {
  const b = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .7, 3, 6), boltMat);
  const from = d.pos.clone(); const aim = P.pos.clone().add(V(0, 1.1, 0)).addScaledVector(P.vel, .32);
  const dir = aim.sub(from).normalize(); b.position.copy(from); b.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  b.userData = { v: dir.multiplyScalar(d.warden ? 34 : 27), t: 4, dmg: d.warden ? 13 : 8 }; scene.add(b); bolts.push(b); audio.fx.laser();
  if (d.warden) { d.exposed = 1.1; }
}

// particles
const sparks = []; const sparkGeo = new THREE.SphereGeometry(.09, 4, 3);
function burst(p, col, n, sz = 1) { const m = new THREE.MeshBasicMaterial({ color: col }); for (let i = 0; i < n; i++) { const s = new THREE.Mesh(sparkGeo, m); s.scale.setScalar(sz); s.position.copy(p); scene.add(s); sparks.push({ s, v: V(R(-1, 1), R(-.2, 1.3), R(-1, 1)).multiplyScalar(R(5, 15)), t: R(.35, .8) }); } }

// ---------------- combat ----------------
function targetDrone(range, minFacing) {
  const f = camFwd(false); let best = null, bs = -1e9;
  for (const d of drones) { if (!d.alive) continue; const to = d.pos.clone().sub(P.pos), dist = to.length(); if (dist > range) continue;
    const fc = to.normalize().dot(f); if (fc < (dist < 10 ? -1 : minFacing)) continue; const s = fc * 1.5 - dist / range; if (s > bs) { bs = s; best = d; } }
  return best;
}
function canTakedown(d) { return d.alive && !d.courier && !d.warden && d.state !== 'alert' && d.pos.distanceTo(P.pos) < 6.5; }
function strike() { if (chase.active && chase.tackle(P.pos)) return;
  if (P.atkCD > 0) return; P.atkCD = .26;
  const td = drones.find(canTakedown);
  if (td) { // silent takedown
    removeDrone(td, false); burst(td.pos, 0x2ee6d6, 16); audio.fx.takedown(); stats.takedowns++; P.focus = Math.min(100, P.focus + 20);
    P.vel.y = Math.max(P.vel.y, 6); slowmo = .35; toast('Silent takedown'); return;
  }
  const t = targetDrone(18, -.2); P.attack = 1; P.comboStep++; audio.fx.whoosh();
  if (!t) return;
  if (t.pos.distanceTo(P.pos) > 3.4) { P.lunge = t; P.swing = null; return; }
  hit(t);
}
function hit(d) {
  P.combo++; P.comboT = 2.3; stats.maxCombo = Math.max(stats.maxCombo, P.combo);
  const heavy = P.combo % 4 === 0; let dmg = heavy ? 2 : 1;
  if (d.warden) dmg = d.exposed > 0 ? dmg * 2 : dmg * .5;
  d.hp -= dmg; d.hit = .15; P.focus = Math.min(100, P.focus + (heavy ? 12 : 7));
  const kb = d.pos.clone().sub(P.pos).setY(.25).normalize().multiplyScalar(heavy ? 26 : 10) ; if (!d.warden) d.vel.add(kb);
  if (!P.ground) P.vel.y = Math.max(P.vel.y, heavy ? 8 : 3.5);
  burst(d.pos, 0xfff0a0, 7); audio.fx.punch(heavy); alertNear(P.pos, 45); d.state = 'alert'; hitstop = heavy ? .09 : .045;
  if (d.hp <= 0) { removeDrone(d, true); P.focus = Math.min(100, P.focus + 12); }
  $('combo').textContent = `×${P.combo}`; $('combo').classList.add('on');
}
function webShot() { if (chase.active && chase.webHit(P.pos)) return; const t = targetDrone(38, .3); if (!t) return; t.stun = t.warden ? 1.2 : 3.5; burst(t.pos, 0xffffff, 10); audio.fx.stun(); P.focus = Math.min(100, P.focus + 4); }

// ---------------- story API ----------------
let gameTime = 0, hours = 18.6, weather = 'clear', wet = 0, fogAmt = 0, cutMode = null, missionMarker = null, slowmo = 0, hitstop = 0, shake = 0, envDirty = true, lastEnvHours = -99;
const waiters = []; let sayChain = Promise.resolve(), skipLine = null;
const G = {
  city, player: P,
  setTime(h, w) { hours = h; if (w) weather = w; envDirty = true; },
  setObjective(t) { $('objText').textContent = t; $('obj').classList.toggle('empty', !t); jobs.current = t; },
  setMarker(v) { missionMarker = v; },
  chase, get chaseInfo() { return chaseInfo; },
  street: (i, j, lane = 0) => V(-HALF + i * (2 * HALF / N), 0, -HALF + j * (2 * HALF / N)),
  setMask(on) { don.setMask(on); },
  hint(t) { const h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('on'), 9000); },
  missionTime: () => gameTime,
  camForward: () => camFwd(true),
  spawnDrone, removeDrone: d => removeDrone(d, false),
  aliveCount: list => list.filter(d => d.alive).length,
  until: pred => new Promise(res => waiters.push({ pred, res })),
  music(i) { if (settings.music > 0) audio.play(i); },
  cutscene(mode) { cutMode = mode; if (mode === 'ledge') { P.pos.copy(LEDGE); P.vel.set(0, 0, 0); P.swing = P.zip = null; } document.body.classList.toggle('cine', !!mode); },
  say(lines) {
    sayChain = sayChain.then(async () => {
      for (const [who, text] of lines) {
        const sub = $('sub'); sub.innerHTML = ''; const b = document.createElement('b'); b.textContent = who; const s = document.createElement('span'); s.textContent = text;
        sub.append(b, s); sub.classList.add('on');
        await Promise.race([audio.speak(who, text), new Promise(r => { skipLine = () => { audio.hush(); r(); }; })]);
        skipLine = null; await new Promise(r => setTimeout(r, 220));
      }
      $('sub').classList.remove('on');
    });
    return sayChain;
  },
  async cinema(name, lines, opts = {}) { await playScene(name, lines, opts); },
  holdInteract(pos, label, secs, onP) {
    return new Promise(res => waiters.push({ hold: { pos, label, secs, onP, p: 0 }, res }));
  },
  chapterComplete() {
    const t = Math.round((gameTime - stats.start) / 60);
    $('endStats').textContent = `${t} min · ${stats.takedowns} silent takedowns · best combo ×${stats.maxCombo} · ${stats.shards}/30 data shards`;
    $('end').classList.add('on'); state = 'menu'; document.exitPointerLock && document.exitPointerLock();
    phone.message('Ms. Okafor', 'Ms. Okafor', 'Keys changed. Get some sleep. We talk tomorrow. All of it.');
  },
};
const jobs = { current: '', log: [] };
// ---------------- cinematic scenes ----------------
const cast = {};
function actor(key, pos, yaw, pose, extra = {}) {
  if (!cast[key]) { cast[key] = cloneChar(key); if (!cast[key]) return null; scene.add(cast[key].root); }
  const a = cast[key]; a.root.visible = true; a.root.position.copy(pos); a.root.rotation.y = yaw; a.pose = pose; Object.assign(a, extra);
  a.rig.pose = (Poses[pose] || Poses.idle)(0); return a;
}
function hideCast() { for (const a of Object.values(cast)) a.root.visible = false; }
const donActor = () => ({ root: don.root, rig: don.rig, pose: 'idle' });
let theoRoom = null;
function buildTheoRoom() { // a small set: Theo's bedroom at night (off-map)
  const g = new THREE.Group(), o = V(-HALF - 400, 0, 0); g.position.copy(o);
  const wall = new THREE.MeshStandardMaterial({ color: 0x5c6a78, roughness: .9 }), floor = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: .7 });
  const B = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.receiveShadow = b.castShadow = true; g.add(b); return b; };
  B(6, .1, 6, 0, 0, 0, floor); B(6, 3, .1, 0, 1.5, -3, wall); B(.1, 3, 6, -3, 1.5, 0, wall); B(.1, 3, 6, 3, 1.5, 0, wall); B(6, .1, 6, 0, 3, 0, wall);
  B(1.6, .02, 1.2, 0, 1.6, -2.94, new THREE.MeshStandardMaterial({ color: 0x0b1330, emissive: 0x18305a, emissiveIntensity: 1.2 }));
  B(2, .5, 1, -1.7, .25, -2.2, new THREE.MeshStandardMaterial({ color: 0x324a70, roughness: .95 }));
  const lamp = new THREE.PointLight(0xffb070, 6, 8, 2); lamp.position.set(1.8, 1.4, -1); g.add(lamp); B(.3, .4, .3, 1.8, 1.0, -1, new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb070, emissiveIntensity: 2 }));
  const fill = new THREE.PointLight(0x8aa6ff, 2, 10, 2); fill.position.set(0, 2.4, 2); g.add(fill);
  if (LIB.ph_wheelchair_01) { const w = LIB.ph_wheelchair_01.scene.clone(true); prepStatic(w); w.position.set(.2, 0, -.6); w.rotation.y = Math.PI * .15; g.add(w); }
  scene.add(g); return { g, o };
}
async function playScene(name, lines, opts) {
  const say = G.say.bind(G); const Pp = P.pos.clone(), f = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), side = V(f.z, 0, -f.x);
  let def = null; don.root.visible = true;
  if (name === 'ledge') {
    don.setMask(false); const d = donActor(); d.pose = 'sitLedge'; d.smile = .25;
    def = { actors: { Don: d }, establish: { path: [Pp.clone().add(V(40, 25, -60)), Pp.clone().add(V(6, 2.5, -9))], look: [Pp.clone().add(V(0, 0, -40)), Pp.clone().add(V(0, 1.2, 0))], dur: 7, fov: 38 },
      shots: { 1: { kind: 'wide', who: 'Don' }, 3: { kind: 'xclose', who: 'Don' } } };
  } else if (name === 'lab') {
    const ok = actor('okafor', Pp.clone().addScaledVector(f, 2.6), P.yaw + Math.PI, 'armsCrossed', { energy: .7 });
    def = { actors: { Don: donActor(), 'Ms. Okafor': ok }, establish: { path: [Pp.clone().add(V(-18, 14, -18)), Pp.clone().add(V(-6, 4, -5))], look: [Pp, Pp.clone().add(V(0, 1.2, 0)).addScaledVector(f, 1.3)], dur: 6, fov: 40 } };
  } else if (name === 'market') {
    const ln = actor('lina', Pp.clone().addScaledVector(f, 2.2).addScaledVector(side, .6), P.yaw + Math.PI, 'idle', { smile: .45, brow: .2 });
    def = { actors: { Don: donActor(), Lina: ln } };
  } else if (name === 'key') {
    const d = donActor(); d.pose = 'holdItem'; def = { actors: { Don: d }, voiceShot: 'close', focus: 'Don',
      establish: { path: [Pp.clone().add(V(0, 9, 0)).addScaledVector(f, 6), Pp.clone().add(V(0, 2.4, 0)).addScaledVector(f, 2.2)], look: [Pp, Pp.clone().add(V(0, 1.2, 0))], dur: 5, fov: 34 } };
  } else if (name === 'voice') {
    const d = donActor(); def = { actors: { Don: d }, voiceShot: 'xclose', focus: 'Don' };
  } else if (name === 'theo') {
    if (!theoRoom) theoRoom = buildTheoRoom();
    const th = actor('theo', theoRoom.o.clone().add(V(.2, .45, -.55)), Math.PI * .15, 'phone', { smile: .3 });
    def = { actors: { Theo: th }, focus: 'Theo', establish: { path: [theoRoom.o.clone().add(V(2.4, 1.6, 2.4)), theoRoom.o.clone().add(V(1.2, 1.4, 1.2))], look: [theoRoom.o.clone().add(V(0, 1.1, -.6)), theoRoom.o.clone().add(V(.2, 1.3, -.6))], dur: 6, fov: 36 } };
  }
  if (!def) { await say(lines); return; }
  await cinema.play(def, lines, say);
  hideCast();
}
const story = createStory(G);
const phone = createPhone({ G, audio, story, settings, saveSettings, city, shards, P, jobs, getHours: () => hours, setTimeMode, setWeatherMode, startCrime, photo: () => enterPhoto(), presets: PRESETS, qKey, stats,
  setGameState: s => { state = s; }, getGameState: () => state, getMarker: () => missionMarker, toggleMask: () => don.setMask(!don.masked) });
G.phone = phone;

// ---------------- free-roam crimes ----------------
let crime = null;
function startCrime() {
  if (!story.S.done) { G.hint('The police scanner opens up after the story missions. Finish Chapter 1 first.'); return false; }
  if (crime) return true;
  const spot = city.rooftop(120, 260, P.pos, 90); const list = [];
  for (let i = 0; i < 3; i++) list.push(spawnDrone(spot.clone().add(V(R(-10, 10), 9 + i * 2, R(-10, 10))), { patrol: true }));
  crime = { list, spot }; G.setObjective('Scanner: Glitch drones robbing a cash machine · stop them'); G.setMarker(spot.clone().setY(spot.y + 6));
  return true;
}
function setTimeMode(m) { settings.timeMode = m; saveSettings(); if (m !== 'auto') { hours = { morning: 8, noon: 13, sunset: 18.6, night: 22.5 }[m]; envDirty = true; } }
function setWeatherMode(m) { settings.weather = m; saveSettings(); if (m !== 'auto') weather = m; }

// ---------------- photo mode ----------------
let photoCam = null; const filters = ['none', 'grayscale(1) contrast(1.25)', 'sepia(.35) saturate(1.3)', 'hue-rotate(-12deg) saturate(.8) brightness(1.05)', 'contrast(1.35) saturate(1.4)'], filterNames = ['Natural', 'Noir', 'Golden hour', 'Cold', 'Punchy'];
let filterI = 0;
function enterPhoto() { phone.close(); state = 'photo'; document.body.classList.add('photo'); photoCam = { dist: 4, h: 1.4 }; $('photoFilter').textContent = filterNames[filterI]; }
function exitPhoto() { state = 'play'; document.body.classList.remove('photo'); cv.style.filter = ''; }
function snap() {
  composer.render(); const tmp = document.createElement('canvas'); tmp.width = 640; tmp.height = Math.round(640 * innerHeight / innerWidth);
  const g = tmp.getContext('2d'); g.filter = filters[filterI]; g.drawImage(cv, 0, 0, tmp.width, tmp.height);
  phone.addPhoto(tmp.toDataURL('image/jpeg', .85)); audio.fx.shutter(); $('flashW').classList.add('on'); setTimeout(() => $('flashW').classList.remove('on'), 120);
}
function photoKey(e) {
  if (e.code === 'Escape' || e.code === 'Tab') { e.preventDefault(); exitPhoto(); }
  if (e.code === 'Space') { e.preventDefault(); snap(); }
  if (e.code === 'KeyF') { filterI = (filterI + 1) % filters.length; cv.style.filter = filters[filterI]; $('photoFilter').textContent = filterNames[filterI]; }
  if (e.code === 'KeyW') photoCam.dist = Math.max(1.5, photoCam.dist - .5); if (e.code === 'KeyS') photoCam.dist = Math.min(30, photoCam.dist + .5);
  if (e.code === 'KeyE') photoCam.h += .4; if (e.code === 'KeyQ') photoCam.h -= .4;
}
$('photoSnap').onclick = snap; $('photoExit').onclick = exitPhoto;
$('photoNext').onclick = () => photoKey({ code: 'KeyF', preventDefault() {} });

// ---------------- toasts / HUD ----------------
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }

// ---------------- environment: time of day + weather ----------------
const dayFog = new THREE.Color(0x9fb3c8), duskFog = new THREE.Color(0xc98466), nightFog = new THREE.Color(0x141a2a), fogCol = new THREE.Color();
function updateEnvironment(dt) {
  if (story.S.done && settings.timeMode === 'auto' && state === 'play') { hours = (hours + dt * 24 / (20 * 60)) % 24; }
  const elev = Math.sin(((hours - 6.5) / 12.6) * Math.PI) * 68; // degrees: sunrise ~6:30, sunset ~19:00
  const az = ((hours - 6) / 24) * 360 + 90;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), THREE.MathUtils.degToRad(az));
  skyU.sunPosition.value.copy(sunDir); envSky.material.uniforms.sunPosition.value.copy(sunDir);
  const day = clamp((elev + 4) / 20, 0, 1), dusk = clamp(1 - Math.abs(elev - 4) / 14, 0, 1), night = clamp((-elev + 2) / 10, 0, 1);
  skyU.rayleigh.value = 1.2 + dusk * 2.6 + (weather === 'rain' ? 2 : 0); skyU.turbidity.value = weather === 'clear' ? 4 + dusk * 6 : 14; skyU.mieCoefficient.value = .004 + dusk * .006;
  sun.position.copy(P.pos).addScaledVector(sunDir, 300); sun.target.position.copy(P.pos);
  sun.intensity = day * (weather === 'rain' ? 1 : weather === 'fog' ? 1.3 : 3.2); sun.color.setHSL(.08, .55 * dusk + .1, .55 + day * .35);
  moon.intensity = night * .35; hemi.intensity = .25 + day * .55 + night * .15;
  hemi.color.setHSL(.6, .4, .5 + day * .25);
  renderer.toneMappingExposure = .42 + day * .2 - dusk * .08 + night * .3;
  // weather transitions
  if (story.S.done && settings.weather === 'auto') { weatherT -= dt; if (weatherT < 0) { weatherT = R(150, 300); weather = ['clear', 'clear', 'rain', 'fog'][(Math.random() * 4) | 0]; } }
  wet = THREE.MathUtils.damp(wet, weather === 'rain' ? 1 : 0, .3, dt); fogAmt = THREE.MathUtils.damp(fogAmt, weather === 'fog' ? 1 : weather === 'rain' ? .45 : 0, .4, dt);
  fogCol.copy(dayFog).lerp(duskFog, dusk * .6).lerp(nightFog, night);
  scene.fog.color.copy(fogCol); scene.fog.density = .0011 + fogAmt * .007 + night * .0004;
  city.setNight(night, wet);
  rainMesh.visible = wet > .05; rainMesh.material.opacity = .35 * wet;
  if (envDirty || Math.abs(hours - lastEnvHours) > .4) { envDirty = false; lastEnvHours = hours; const rt = pmrem.fromScene(envScene, .04); if (scene.environment) scene.environment.dispose(); scene.environment = rt.texture; }
  return { night, day };
}
let weatherT = 200;

// ---------------- main update ----------------
const tmp = V();
function update(dt, t) {
  const playing = state === 'play' && !cutMode;
  const f = camFwd(true), r = V(-f.z, 0, f.x);
  const ix = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + stick.x, iz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) - stick.y;
  const wish = V().addScaledVector(f, iz).addScaledVector(r, ix); if (wish.length() > 1) wish.normalize();
  const press = k => playing && act[k] && !prev[k];
  P.atkCD -= dt; P.iframe -= dt; P.dodgeCD -= dt; P.wallCD -= dt; P.attack = Math.max(0, P.attack - dt * 4); P.flip = Math.max(0, P.flip - dt * 1.6);
  if ((P.comboT -= dt) <= 0 && P.combo) { P.combo = 0; $('combo').classList.remove('on'); }

  if (playing) {
    // ---- traversal input ----
    if (act.swing && !P.swing && !P.zip && !P.lunge) {
      if (P.ground) { P.vel.y = 10; P.ground = false; }
      if (!P.ground) { const an = findAnchor(); if (an) attachSwing(an); }
    }
    if (!act.swing && P.swing) releaseSwing();
    if (press('zip') && !hold) {
      const o = P.pos.clone().add(V(0, 1.5, 0)), d = camFwd(false), h = raycast(o, d, 95);
      if (h) { const p = o.clone().addScaledVector(d, h.t);
        const toLedge = h.n.y === 0 && h.b.h - p.y < 9 ? V(p.x - h.n.x * 1.2, h.b.h + .2, p.z - h.n.z * 1.2) : p.addScaledVector(h.n, .6);
        P.zip = toLedge; P.swing = null; audio.fx.thwip(); }
    }
    if (press('atk')) strike();
    if (press('web')) webShot();
    if (press('heal') && P.focus >= 100) { P.hp = Math.min(100, P.hp + 55); P.focus = 0; toast('Focus: healed'); }
    if (press('dodge') && P.dodgeCD <= 0) { P.iframe = .5; P.dodgeCD = .65; const side = wish.length() > .1 ? wish.clone() : r.clone(); P.vel.addScaledVector(side, 17); P.vel.y = Math.max(P.vel.y, 4); P.flip = 1; audio.fx.whoosh(); if (sense > .4) { P.focus = Math.min(100, P.focus + 10); toast('Perfect dodge'); } }
    if (press('jump')) {
      if (P.ground) { P.vel.y = 12; P.ground = false; P.jumps = 1; }
      else if (P.wall || P.touch) { P.vel.addScaledVector(P.wall || P.touch, 15); P.vel.y = 13; P.wall = null; P.wallCD = .35; P.flip = 1; }
      else if (P.jumps < 2) { P.vel.y = Math.max(P.vel.y, 10); P.jumps = 2; P.flip = 1; }
    }
  }
  // ---- movement ----
  if (playing) {
    if (P.lunge) { if (!P.lunge.alive) P.lunge = null; else { const to = P.lunge.pos.clone().sub(P.pos).sub(V(0, 1, 0)); if (to.length() < 2.6) { hit(P.lunge); P.lunge = null; P.vel.multiplyScalar(.15); } else P.vel.copy(to.normalize().multiplyScalar(42)); } }
    else if (P.zip) { const to = P.zip.clone().sub(P.pos); if (to.length() < 1.6) { P.zip = null; P.vel.set(0, 9, 0).addScaledVector(camFwd(true), 6); } else P.vel.copy(to.normalize().multiplyScalar(52)); }
    else if (P.touch && iz > .3 && P.wallCD <= 0 && !P.swing && wish.dot(P.touch) < -.3) { const n = P.touch; P.ground = false; P.wall = n; const along = wish.clone().addScaledVector(n, -wish.dot(n)); P.vel.set(along.x * 7 - n.x * 2, 15, along.z * 7 - n.z * 2); }
    else if (P.ground) { const run = 13 + (P.runT > 1.2 ? 6 : 0), tgt = wish.clone().multiplyScalar(run); P.vel.x += (tgt.x - P.vel.x) * Math.min(1, dt * 10); P.vel.z += (tgt.z - P.vel.z) * Math.min(1, dt * 10); P.runT = wish.length() > .3 ? (P.runT || 0) + dt : 0; }
    else if (P.wall && iz > .3 && !P.swing && P.wallCD <= 0) { const n = P.wall, along = wish.clone().addScaledVector(n, -wish.dot(n)); P.vel.set(along.x * 7 - n.x * 2, 15, along.z * 7 - n.z * 2); }
    else {
      P.vel.y -= (P.swing ? 34 : 30) * dt;
      if (P.swing) {
        // steer: turn the horizontal velocity toward where the camera looks, keep speed
        const hv = V(P.vel.x, 0, P.vel.z), hs = hv.length();
        if (hs > 2 && hv.dot(P.swing.dir0) > 0) { const steer = f.clone().addScaledVector(r, ix * .8).normalize(); const cur = hv.clone().normalize(); const ang = Math.atan2(cur.x * steer.z - cur.z * steer.x, cur.dot(steer));
          const turn = clamp(ang, -2.2 * dt, 2.2 * dt); const c = Math.cos(turn), sn = Math.sin(turn); P.vel.x = cur.x * c - cur.z * sn; P.vel.z = cur.x * sn + cur.z * c; P.vel.x *= hs; P.vel.z *= hs; }
        // pump: a little push along the swing on the downswing when holding forward
        if (iz > .2 && P.vel.y < 0) P.vel.addScaledVector(V(P.vel.x, 0, P.vel.z).normalize(), 9 * dt);
      } else { P.vel.addScaledVector(wish, 10 * dt); }
      P.vel.multiplyScalar(1 - .05 * dt);
    }
    P.pos.addScaledVector(P.vel, dt);
    if (P.swing) { const s = P.swing, d = P.pos.clone().sub(s.a), L = d.length(); s.t += dt; s.len = Math.max(9, s.len - 1.6 * dt);
      if (L > s.len) { d.divideScalar(L); const over = L - s.len; P.pos.addScaledVector(d, -over * (s.t < .12 ? .35 : .85)); const rad = P.vel.dot(d); if (rad > 0) P.vel.addScaledVector(d, -rad * (s.t < .12 ? .6 : 1)); }
      if (P.pos.y < 4 && P.vel.y < 0) P.vel.y *= .6;                                  // never scrape the street
      // let go once the arc has carried Don past the anchor and he's rising (or the line is spent): chain to the next
      const past = P.pos.clone().sub(s.a).setY(0).dot(s.dir0);
      if (P.pos.y > s.a.y - 2 || (past > 3 && P.vel.y > 0 && s.t > .5) || s.t > 2.4 || (P.vel.dot(s.dir0) < -2 && s.t > .4)) releaseSwing();
      const sp = P.vel.length(); if (sp > 46) P.vel.multiplyScalar(46 / sp); }
    // auto-chain: holding swing grabs the next line on the way down
    if (!P.swing && act.swing && !P.ground && P.vel.y < -1.5 && !P.zip && !P.lunge) { const an = findAnchor(); if (an) attachSwing(an); }
    collide();
    const lim = HALF + 40; P.pos.x = clamp(P.pos.x, -lim - 60, lim); P.pos.z = clamp(P.pos.z, -lim, lim);
    if (P.pos.x > HALF + 6 && P.pos.y < .5) { P.pos.copy(P.safe); P.vel.set(0, 0, 0); toast('Too wet. Back to the rooftops.'); }
  }
  // perch / stealth state
  const hsp = Math.hypot(P.vel.x, P.vel.z);
  P.still = P.ground && hsp < .5 ? P.still + dt : 0; P.perched = P.still > .4 && P.pos.y > 14;
  if (P.ground && P.pos.y > 5) P.safe.copy(P.pos);

  chaseInfo = chase.update(dt, t, P.pos);
  // ---- drones ----
  sense = Math.max(0, sense - dt * 3);
  let tdPrompt = false;
  for (const d of drones) {
    if (!d.alive) continue;
    for (const ro of d.m.rotors) ro.rotation.y += dt * 40;
    d.hit -= dt; d.exposed -= dt;
    if (d.m.core) d.m.core.material.emissiveIntensity = d.exposed > 0 ? 6 : .3;
    const col = d.state === 'alert' ? 0xff3322 : d.aware > .05 ? 0xffa21a : 0xe8f3ff; d.m.eyeM.emissive.setHex(d.hit > 0 ? 0xffffff : col);
    if (!playing) continue;
    if (d.stun > 0) { d.stun -= dt; d.vel.y -= 9 * dt; d.vel.multiplyScalar(1 - 2 * dt); d.pos.addScaledVector(d.vel, dt); d.pos.y = Math.max(city.groundAt(d.pos.x, d.pos.z, d.pos.y) + 1, d.pos.y); continue; }
    if (d.courier) { const tg = d.path[d.pi], to = tg.clone().sub(d.pos); if (to.length() < 3) d.pi = (d.pi + 1) % d.path.length; d.pos.addScaledVector(to.normalize(), 20 * dt); d.pos.addScaledVector(d.vel, dt); d.vel.multiplyScalar(1 - 3 * dt); d.mesh.lookAt(tg); continue; }
    const toP = P.pos.clone().add(V(0, 1, 0)).sub(d.pos), dist = toP.length();
    if (d.state !== 'alert') {
      d.ph += dt * .45; const tgt = d.home.clone().add(V(Math.cos(d.ph) * 8, Math.sin(d.ph * 2) * .6, Math.sin(d.ph) * 8));
      const fwd = tgt.clone().sub(d.pos); d.pos.addScaledVector(fwd, dt * 1.2); d.mesh.lookAt(d.pos.clone().add(V(-Math.sin(d.ph), 0, Math.cos(d.ph))));
      const look = V(-Math.sin(d.ph), 0, Math.cos(d.ph)), seeing = dist < 30 && (toP.clone().normalize().dot(look) > .35 || dist < 6);
      let rate = seeing ? (1.4 - dist / 30) * (P.perched ? .3 : 1) * (P.pos.y > d.pos.y + 5 ? .55 : 1) : -.5;
      d.aware = clamp(d.aware + rate * dt, 0, 1);
      if (d.aware >= 1) { d.state = 'alert'; alertNear(d.pos, 45); audio.fx.alert(); }
      if (canTakedown(d)) tdPrompt = true;
    } else {
      d.ph += dt * .5; const R0 = d.warden ? 18 : 10;
      const home = P.pos.clone().add(V(Math.cos(d.ph + d.r) * R0, d.warden ? 10 : 5, Math.sin(d.ph + d.r) * R0));
      if (dist < 130) d.vel.addScaledVector(home.sub(d.pos), dt * 1.8);
      d.vel.multiplyScalar(1 - 1.6 * dt); d.pos.addScaledVector(d.vel, dt); d.mesh.lookAt(P.pos.x, P.pos.y + 1, P.pos.z);
      d.fire -= dt; if (dist < 70 && d.fire <= 0) { d.fire = d.warden ? R(.7, 1.3) : R(2, 3.4); fireBolt(d); if (d.warden) setTimeout(() => d.alive && fireBolt(d), 180); }
    }
    d.pos.y = Math.max(d.pos.y, city.groundAt(d.pos.x, d.pos.z, d.pos.y + 2) + 1.5);
  }
  $('prompt').classList.toggle('on', tdPrompt && playing); if (tdPrompt) $('prompt').textContent = touch ? 'HIT: silent takedown' : 'F: silent takedown';
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.position.addScaledVector(b.userData.v, dt); b.userData.t -= dt;
    const dd = b.position.distanceTo(tmp.copy(P.pos).setY(P.pos.y + 1)); if (dd < 8 && dd > 1.2) sense = 1;
    if (dd < 1.2) { if (P.iframe <= 0) { P.hp -= b.userData.dmg; shake = .35; audio.fx.hurt(); $('hurt').classList.add('on'); setTimeout(() => $('hurt').classList.remove('on'), 160); P.combo = 0; $('combo').classList.remove('on'); } b.userData.t = 0; }
    if (b.userData.t <= 0) { scene.remove(b); bolts.splice(i, 1); } }
  if (P.hp <= 0) { P.hp = 100; P.pos.copy(P.safe).add(V(0, 1, 0)); P.vel.set(0, 0, 0); P.swing = P.zip = P.lunge = null; G.say([['Ms. Okafor', "Suit's down. I've rebooted you somewhere safe. Breathe, Don."]]); }
  P.hp = Math.min(100, P.hp + dt * 1.6);
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t -= dt; s.v.y -= 22 * dt; s.s.position.addScaledVector(s.v, dt); if (s.t <= 0) { scene.remove(s.s); sparks.splice(i, 1); } }
  for (let i = shards.length - 1; i >= 0; i--) { const s = shards[i]; s.rotation.y += dt * 2; if (s.position.distanceTo(tmp.copy(P.pos).setY(P.pos.y + 1)) < 2.3) { scene.remove(s); shards.splice(i, 1); stats.shards++; audio.fx.pickup(); toast(`Data shard ${stats.shards}/30`); } }

  // crimes
  if (crime && crime.list.every(d => !d.alive)) { crime = null; stats.crimes++; P.focus = 100; G.setMarker(null); G.setObjective('Free roam: explore New Harbor. Open the Pear Phone (TAB) for crimes, music and more.'); toast('Crime stopped'); phone.message('Scanner', 'Police scanner', 'Incident on your marker cleared. Unknown vigilante reported. Again.'); }

  // story waiters
  for (let i = waiters.length - 1; i >= 0; i--) {
    const w = waiters[i];
    if (w.hold) { const near = P.pos.distanceTo(w.hold.pos) < 4.2; const hp = $('prompt');
      if (near && playing) { hp.classList.add('on'); hp.textContent = touch ? 'Hold ZIP to lift the shutter' : w.hold.label; if (act.use) { w.hold.p += dt / w.hold.secs; w.hold.onP(Math.min(1, w.hold.p)); } }
      hold = near ? w.hold : hold;
      if (w.hold.p >= 1) { hp.classList.remove('on'); hold = null; waiters.splice(i, 1); w.res(); audio.fx.punch(true); } continue; }
    if (state === 'play' && w.pred()) { waiters.splice(i, 1); w.res(); }
  }

  // ---- Don's animation ----
  if (hsp > .6 && !P.wall) P.yaw = lerpAng(P.yaw, Math.atan2(P.vel.x, P.vel.z), Math.min(1, dt * 12));
  if (P.wall && !P.ground) P.yaw = Math.atan2(-P.wall.x, -P.wall.z);
  if (cutMode === 'ledge') P.yaw = Math.PI;
  don.root.position.copy(P.pos); don.root.rotation.y = P.yaw;
  const mode = cutMode ? 'ground' : P.lunge ? 'lunge' : P.zip ? 'zip' : P.swing ? 'swing' : P.wall && !P.ground ? 'wall' : P.ground ? 'ground' : 'air';
  if (!cinema.active) animatePlayer(mode, hsp, dt, t);
  rope.visible = !!(P.swing || P.zip);
  if (rope.visible) { const hand = V(); ((P.swing && don.rig.b.hand_l && P.swing.a.clone().sub(P.pos).applyAxisAngle(V(0, 1, 0), -P.yaw).x > .08 * P.swing.a.distanceTo(P.pos)) ? don.rig.b.hand_l : don.hand).getWorldPosition(hand); placeRope(hand, P.swing ? P.swing.a : P.zip); }
  audio.setLoops(P.vel.length(), wet > .3, P.pos.y < 30);
}
let hold = null, sense = 0, gait = 0;
function animatePlayer(mode, hsp, dt, t) {
  let pose;
  if (cutMode === 'ledge') pose = Poses.sitLedge(t);
  else if (P.attack > 0 && mode !== 'swing') pose = Poses.strike(P.comboStep % 4, 1 - P.attack);
  else if (P.flip > 0) pose = Poses.flip(1 - P.flip);
  else if (mode === 'swing') { const a = P.swing.a.clone().sub(P.pos).sub(V(0, 1.4, 0)); a.applyAxisAngle(V(0, 1, 0), -P.yaw); pose = Poses.swing(t, a); }
  else if (mode === 'wall') pose = Poses.wallrun(t);
  else if (mode === 'zip' || mode === 'lunge') pose = Poses.zip();
  else if (mode === 'air') pose = Poses.jump(P.vel.y);
  else if (P.perched) pose = Poses.perch(t);
  else if (hsp > .4) { gait += dt * (2.2 + hsp * .62); pose = Poses.locomotion(gait, hsp); }
  else pose = Poses.idle(t);
  don.rig.update(dt, pose, mode === 'ground' ? 12 : 9);
}
function lerpAng(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
function collide() {
  P.ground = false; P.wall = null; P.touch = null; const rad = .4;
  if (P.pos.y <= .18) { P.pos.y = .18; if (P.vel.y < 0) { if (P.vel.y < -18) audio.fx.land(); P.vel.y = 0; } P.ground = true; }
  for (const b of city.near(P.pos.x, P.pos.z)) {
    const px = Math.min(P.pos.x - (b.minX - rad), (b.maxX + rad) - P.pos.x), pz = Math.min(P.pos.z - (b.minZ - rad), (b.maxZ + rad) - P.pos.z);
    if (px <= 0 || pz <= 0 || P.pos.y >= b.h + .01) continue;
    if (b.h - P.pos.y < 1.3 && P.vel.y <= 2) { P.pos.y = b.h; if (P.vel.y < -18) audio.fx.land(); if (P.vel.y < 0) P.vel.y = 0; P.ground = true; continue; }
    if (px < pz) { const s = P.pos.x < b.cx ? -1 : 1; P.pos.x += s * px; if (P.vel.x * s < 0) P.vel.x = 0; P.wall = V(s, 0, 0); }
    else { const s = P.pos.z < b.cz ? -1 : 1; P.pos.z += s * pz; if (P.vel.z * s < 0) P.vel.z = 0; P.wall = V(0, 0, s); }
    P.touch = P.wall;
    if (P.swing) P.vel.y = Math.max(P.vel.y, 6);
  }
  if (P.ground) { P.swing = null; P.jumps = 0; P.zip = null; P.wall = null; }
}

// ---------------- camera ----------------
const camPos = V(); let titleT = 0;
function updateCamera(dt) {
  if (cinema.active) return;
  // auto-follow: when the player isn't steering the camera, drift it behind Don's travel while swinging/running fast
  lookT += dt;
  if (state === 'play' && !cutMode && lookT > .8 && (P.swing || (!P.ground && P.vel.length() > 14) || (P.ground && Math.hypot(P.vel.x, P.vel.z) > 10))) {
    const hv = Math.hypot(P.vel.x, P.vel.z); if (hv > 6) { const target = Math.atan2(-P.vel.x, -P.vel.z); yaw = lerpAng(yaw, target, Math.min(1, dt * 1.2)); pitch += (-.16 - pitch) * Math.min(1, dt * .8); }
  }
  if (state === 'title' || cutMode === 'ledge') {
    const head = V(); don.head.getWorldPosition(head);
    titleT += dt * .12; const a = .55 + Math.sin(titleT) * .3, dist = state === 'title' ? .95 : 2.8;
    const facing = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), side = V(facing.z, 0, -facing.x);
    camera.position.copy(head).addScaledVector(facing, Math.cos(a) * dist).addScaledVector(side, Math.sin(a) * dist).add(V(0, state === 'title' ? .02 : .45, 0));
    // frame Don on the right third on the title screen, with the city behind him
    const look = head.clone().addScaledVector(side, state === 'title' ? .32 : 0).add(V(0, state === 'title' ? -.02 : -.3, 0));
    camera.lookAt(look); camPos.copy(camera.position); return;
  }
  if (state === 'photo') { const f = camFwd(false); camera.position.copy(P.pos).add(V(0, photoCam.h, 0)).addScaledVector(f, -photoCam.dist); camera.lookAt(P.pos.clone().add(V(0, photoCam.h * .7, 0))); return; }
  const sp = P.vel.length(), dist = 5.2 + Math.min(5.5, sp * .085), f = camFwd(false);
  const target = P.pos.clone().add(V(0, 1.9, 0)), want = target.clone().addScaledVector(f, -dist).add(V(-f.z, 0, f.x).multiplyScalar(.7));
  const dir = want.clone().sub(target), L = dir.length(); dir.normalize();
  const hit = raycast(target, dir, L); if (hit) want.copy(target).addScaledVector(dir, Math.max(.8, hit.t - .5));
  want.y = Math.max(want.y, .6);
  camPos.lerp(want, Math.min(1, dt * 10)); camera.position.copy(camPos);
  if (shake > 0) { shake -= dt; camera.position.add(V(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(shake * .5)); }
  camera.lookAt(target.addScaledVector(f, 4));
  camera.fov += ((70 + Math.min(20, sp * .26)) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
}

// ---------------- HUD ----------------
const proj = V();
function hud() {
  if (chase.active && chaseInfo) {
    const d = Math.round(chaseInfo.dist), esc = Math.round(chaseInfo.frac * 100);
    $('objText').textContent = `Catch the moped thief · ${d} m away · webs ${chaseInfo.hits}/3 · ${d < 28 ? 'IN RANGE — press Q' : 'get closer'}`;
    $('obj').classList.remove('empty'); document.documentElement.style.setProperty('--esc', esc + '%');
    document.body.classList.add('chasing');
  } else document.body.classList.remove('chasing');
  { const sp = P.vel.length(); document.documentElement.style.setProperty('--spd', clamp((sp - 24) / 30, 0, 1).toFixed(2)); }
  $('hpBar').style.width = P.hp + '%'; $('focusBar').style.width = P.focus + '%'; $('focusReady').classList.toggle('on', P.focus >= 100);
  $('sense').style.opacity = sense; $('clock').textContent = fmtTime(hours);
  $('stealth').classList.toggle('on', P.perched && drones.some(d => d.alive && d.state !== 'alert'));
  const m = $('marker');
  if (missionMarker && state === 'play' && !cutMode) {
    proj.copy(missionMarker).project(camera); let x = (proj.x * .5 + .5) * innerWidth, y = (-proj.y * .5 + .5) * innerHeight;
    if (proj.z > 1) { x = innerWidth - x; y = innerHeight - 40; }
    m.style.transform = `translate(${clamp(x, 30, innerWidth - 30)}px,${clamp(y, 110, innerHeight - 40)}px)`; m.classList.add('on');
    m.lastChild.textContent = Math.round(missionMarker.distanceTo(P.pos)) + ' m';
  } else m.classList.remove('on');
  for (const d of drones) {
    if (!d.alive) continue; proj.copy(d.pos).add(V(0, 1.4 * d.r, 0)).project(camera);
    const vis = proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1 && d.pos.distanceTo(P.pos) < 70 && !d.courier && state === 'play';
    d.ui.style.display = vis ? 'block' : 'none'; if (!vis) continue;
    d.ui.style.transform = `translate(${(proj.x * .5 + .5) * innerWidth}px,${(-proj.y * .5 + .5) * innerHeight}px)`;
    d.ui.className = 'dui ' + (d.state === 'alert' ? 'alert' : d.aware > .05 ? 'sus' : 'calm');
    d.ui.textContent = d.state === 'alert' ? '!' : d.aware > .05 ? '?' : '';
    d.ui.style.setProperty('--a', d.aware);
  }
}
const fmtTime = h => { const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };

// ---------------- loop ----------------
let last = performance.now(), frames = 0, fpsT = 0;
function loop(now) {
  // real-time at any frame rate: up to 0.1 s per frame, physics in <=33 ms sub-steps
  const raw = Math.min(.1, (now - last) / 1000); last = now; let dt = raw;
  if (hitstop > 0) { hitstop -= dt; dt *= .05; }
  if (slowmo > 0) { slowmo -= dt; dt *= .35; }
  if (state === 'phone') dt *= .25;
  const t = now / 1000;
  if (state !== 'title' && state !== 'photo') { gameTime += dt; const n = Math.ceil(dt / .034) || 1; for (let i = 0; i < n; i++) { update(dt / n, t); if (i === 0) Object.assign(prev, act); } }
  else if (state === 'title') { don.root.position.copy(P.pos); don.root.rotation.y = Math.PI; P.yaw = Math.PI; don.rig.update(dt, Poses.idle(t)); don.rig.smile = .35; }
  city.updateTraffic(dt); city.updatePeds(dt, t, P.pos);
  cinema.update(dt, t);
  updateEnvironment(dt); updateCamera(dt);
  if (state !== 'title') hud();
  phone.tick(dt);
  rainUpdate(dt);
  composer.render();
  frames++; fpsT += raw; if (fpsT > 1) { $('fps').textContent = frames + ' fps'; frames = 0; fpsT = 0; }
  requestAnimationFrame(loop);
}
function rainUpdate(dt) {
  if (!rainMesh.visible) return; const c = camera.position;
  for (let i = 0; i < RAIN; i++) { const s = rainSeed[i]; s[1] -= dt * 38; if (s[1] < -10) s[1] += 90;
    const x = c.x + s[0], y = c.y + s[1] - 30, z = c.z + s[2]; rp.set([x, y, z, x + .05, y + .9, z], i * 6); }
  rainGeo.attributes.position.needsUpdate = true;
}

// ---------------- title / start ----------------
don.setMask(false);
updateEnvironment(0);
$('qualityLabel').textContent = `Graphics: ${Q.name}` + (settings.quality === 'auto' ? ' (auto)' : '');
$('play').onclick = () => {
  audio.init(); $('title').classList.add('gone'); document.body.classList.add('playing');
  state = 'play'; stats.start = gameTime; yaw = Math.PI; pitch = -.1;
  if (settings.music > 0) setTimeout(() => audio.play(0), 4000);
  story.run();
};
$('credits').onclick = () => $('creditsBox').classList.toggle('on');
$('roam').onclick = () => { $('end').classList.remove('on'); state = 'play'; };
requestAnimationFrame(loop);
// test hook: advance the simulation without rendering (used by automated playtests)
const __step = (n = 60, dt = 1 / 60) => { for (let i = 0; i < n; i++) { const t = performance.now() / 1000 + i * dt; gameTime += dt; update(dt, t); Object.assign(prev, act); cinema.update(dt, t); updateCamera(dt); } };
window.__sb = { step: __step, setView: (y, p) => { yaw = y; if (p !== undefined) pitch = p; }, camF: () => camFwd(true), get marker() { return missionMarker; }, skipLine: () => skipLine && skipLine(), act, K, LIB, renderer, scene, cinema, cast, camera, don, P, drones, story, G, get state() { return state; }, set state(v) { state = v; }, phone, city, setHours: h => { hours = h; envDirty = true; } };
