// Asset loading with a progress bar, material fix-ups for MakeHuman/MPFB exports, and character wrappers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skelClone } from 'three/addons/utils/SkeletonUtils.js';
import { HumanRig } from './anim.js';

const loader = new GLTFLoader();
export const LIB = {};
export const FAILED = [];
// .json glTF with its binary buffer inlined as base64: decode it here and hand GLTFLoader a GLB built in memory
// (the hosted page may not fetch data: URIs, and only its own files of served types)
async function loadJsonGltf(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url);
  const j = await r.json(); let bin = null;
  if (j.buffers && j.buffers.length) {
    const u = j.buffers[0].uri || '';
    if (u.startsWith('data:')) { const b64 = u.slice(u.indexOf(',') + 1), raw = atob(b64); bin = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i); delete j.buffers[0].uri; }
  }
  const enc = new TextEncoder(); let js = enc.encode(JSON.stringify(j)); const jpad = (4 - js.length % 4) % 4;
  const blen = bin ? bin.length + (4 - bin.length % 4) % 4 : 0, total = 12 + 8 + js.length + jpad + (bin ? 8 + blen : 0);
  const out = new Uint8Array(total), dv = new DataView(out.buffer); let o = 0;
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true); o = 12;
  dv.setUint32(o, js.length + jpad, true); dv.setUint32(o + 4, 0x4E4F534A, true); out.set(js, o + 8); out.fill(0x20, o + 8 + js.length, o + 8 + js.length + jpad); o += 8 + js.length + jpad;
  if (bin) { dv.setUint32(o, blen, true); dv.setUint32(o + 4, 0x004E4942, true); out.set(bin, o + 8); }
  const base = url.slice(0, url.lastIndexOf('/') + 1);
  return await new Promise((res, rej) => loader.parse(out.buffer, base, res, rej));
}
export async function loadAll(list, onProgress) {
  let done = 0; const n = Object.keys(list).length;
  await Promise.all(Object.entries(list).map(async ([k, url]) => {
    try { LIB[k] = url.endsWith('.json') ? await loadJsonGltf(url) : await loader.loadAsync(url); }
    catch (e) { console.warn('asset failed', url, e); FAILED.push(k); }
    done++; onProgress(done / n, k);
  }));
}
const ALPHA = /curly|hair|eyebrow|eyelash|bob|braid|ponytail|long0|short0|afro|cortu|culturalibre|toigo|elvs|o4saken|littleright|rehman|bun/i;
export function prepCharacter(root, shadows = true) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = shadows; o.receiveShadow = false;
    const m = o.material;
    if (ALPHA.test(o.name)) { m.alphaTest = .4; m.side = THREE.DoubleSide; m.transparent = false; m.depthWrite = true; }
    else { m.transparent = false; m.alphaTest = 0; m.depthWrite = true; }   // glTF BLEND materials arrive with depthWrite off: skin must occlude teeth/eyes
    if (/low-poly|high-poly/.test(o.name)) { m.roughness = .1; }
    if (m.map) m.map.anisotropy = 4;
  });
  return root;
}
export function prepStatic(root, shadows = true) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = shadows; o.receiveShadow = true;
    const m = o.material;
    if (m && !/glass/i.test(m.name) && m.transparent && !m.alphaMap) { m.transparent = false; m.depthWrite = true; if (m.map) m.alphaTest = m.alphaTest || 0; }
    if (m && /roof_felt|bitumen|tar/i.test(m.name)) { m.color.setScalar(2.4); m.roughness = .85; }   // scanned felt is near-black: lift it so roofs read in game light
    if (m && /glass/i.test(m.name)) { m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, .55); m.depthWrite = false; m.envMapIntensity = 1.6; m.roughness = Math.min(m.roughness ?? .1, .08); m.metalness = .6; }
  });
  return root;
}
export function cloneChar(key) {
  const src = LIB[key]; if (!src) return null;
  const root = skelClone(src.scene); prepCharacter(root);
  const wrap = new THREE.Group(); wrap.add(root);
  const rig = new HumanRig(root);
  return { root: wrap, model: root, rig };
}
// Don: masked (homemade suit) and unmasked parts on the same rig.
export function makeDon() {
  const c = cloneChar('donSuit'); const parts = { mask: [], face: [] };
  c.model.traverse(o => {
    if (!o.isMesh) return;
    if (/^(Mask|Lens)/.test(o.name)) parts.mask.push(o);
    else if (/curly|eyebrow|eyelash|low-poly|teeth/i.test(o.name)) parts.face.push(o);
  });
  const head = c.rig.b.head, hand = c.rig.b.hand_r;
  const don = { ...c, head, hand, masked: false,
    setMask(on) { don.masked = on; parts.mask.forEach(o => o.visible = on); parts.face.forEach(o => o.visible = !on); } };
  don.setMask(false);
  return don;
}
