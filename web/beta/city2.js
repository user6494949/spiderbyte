// New Harbor, built from the Blender building kit + scanned Poly Haven street props.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIB, prepStatic, cloneChar } from './loader.js';
import { Poses } from './anim.js';
export const BLOCK = 56, STREET = 20, N = 6, CELL = BLOCK + STREET, HALF = (N * CELL) / 2;
const R = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0];

// ---------- collision bands per building template (local space, rest at origin) ----------
const TPL = {};
function template(key) {
  if (TPL[key]) return TPL[key];
  const g = LIB[key]; if (!g) return null;
  const root = g.scene; prepStatic(root); root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), ctr = box.getCenter(new THREE.Vector3());
  // vertical bands -> stacked boxes (handles setbacks, twisting towers)
  const step = 4, nb = Math.ceil((box.max.y - box.min.y) / step), bands = Array.from({ length: nb }, () => [1e9, -1e9, 1e9, -1e9]);
  const v = new THREE.Vector3();
  root.traverse(o => {
    if (!o.isMesh) return; const pos = o.geometry.attributes.position;
    if (o.material && /glass|lens/i.test(o.material.name) && pos.count < 50) return;
    const stride = Math.max(1, Math.floor(pos.count / 6000));
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); const k = Math.min(nb - 1, Math.max(0, Math.floor((v.y - box.min.y) / step))); const b = bands[k];
      if (v.x < b[0]) b[0] = v.x; if (v.x > b[1]) b[1] = v.x; if (v.z < b[2]) b[2] = v.z; if (v.z > b[3]) b[3] = v.z;
    }
  });
  const boxes = []; let cur = null;
  for (let k = 0; k < nb; k++) {
    const b = bands[k]; if (b[0] > b[1]) continue; const top = (k + 1) * step;
    const same = cur && Math.abs(cur.e[0] - b[0]) < 1.2 && Math.abs(cur.e[1] - b[1]) < 1.2 && Math.abs(cur.e[2] - b[2]) < 1.2 && Math.abs(cur.e[3] - b[3]) < 1.2;
    if (same) { cur.top = top; cur.e = [Math.min(cur.e[0], b[0]), Math.max(cur.e[1], b[1]), Math.min(cur.e[2], b[2]), Math.max(cur.e[3], b[3])]; }
    else { cur = { e: b.slice(), top }; boxes.push(cur); }
  }
  // drop thin top-of-tower spikes from collision (spires / antennas) so roofs stay landable
  const out = boxes.filter(b => (b.e[1] - b.e[0]) > 3 || b.top < 20).map(b => ({ minX: b.e[0] - ctr.x, maxX: b.e[1] - ctr.x, minZ: b.e[2] - ctr.z, maxZ: b.e[3] - ctr.z, top: Math.min(b.top, box.max.y - box.min.y) }));
  return (TPL[key] = { root, box, ctr, size: box.getSize(new THREE.Vector3()), boxes: out, floor: box.min.y });
}

// instancing helper: InstancedMesh per sub-mesh of a GLB
function instancer(scene, key, count, shadow = false) {
  const g = LIB[key]; if (!g) return null; const parts = [];
  g.scene.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(g.scene);
  g.scene.traverse(o => { if (o.isMesh) { const im = new THREE.InstancedMesh(o.geometry, o.material, count); im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.userData.local = o.matrixWorld.clone(); im.count = 0; scene.add(im); parts.push(im); } });
  const m = new THREE.Matrix4(); let n = 0;
  return { box, parts, add(mat) { if (n >= count) { if (!this.warned) { console.warn('instancer full', key, count); this.warned = 1; } return -1; } for (const im of parts) { m.multiplyMatrices(mat, im.userData.local); im.setMatrixAt(n, m); im.count = n + 1; } n++; return n - 1; },
    set(i, mat) { if (i < 0) return; for (const im of parts) { m.multiplyMatrices(mat, im.userData.local); im.setMatrixAt(i, m); } }, flush() { for (const im of parts) im.instanceMatrix.needsUpdate = true; } };
}

function texMat(name, repeat, rough = .9, tint) {
  const tl = new THREE.TextureLoader(), d = tl.load(`assets/tex/${name}_diff.jpg`), n = tl.load(`assets/tex/${name}_nor.jpg`);
  for (const t of [d, n]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; }
  d.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: d, normalMap: n, roughness: rough, color: tint || 0xffffff });
}

export function buildCity(scene, Q) {
  const buildings = [], grid = new Map(), landmarks = {}, glassMats = new Set(), litMats = new Set();
  const cellOf = v => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
  function addBox(b) {
    buildings.push(b);
    for (let i = cellOf(b.minX - 2); i <= cellOf(b.maxX + 2); i++) for (let j = cellOf(b.minZ - 2); j <= cellOf(b.maxZ + 2); j++) {
      const k = i * 1000 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b); }
  }
  // place a building template: centred on (x,z), bottom on the ground, rotated by quarter turns
  const bInst = {}, bRec = [], pm = new THREE.Matrix4(), pv = new THREE.Matrix4();
  function place(key, x, z, quarter = 0, sy = 1, kind = key) {
    const t = template(key); if (!t) return null;
    // one InstancedMesh per template sub-mesh for the whole city (hundreds of draw calls instead of thousands)
    if (!bInst[key]) { bInst[key] = instancer(scene, key, 260, (Q.shadow || 0) >= 2048);
      t.root.traverse(c => { if (c.isMesh) { const m = c.material; if (m && /glass/i.test(m.name)) glassMats.add(m); if (m && m.emissive && m.emissive.getHex() && !/glass/i.test(m.name)) litMats.add(m); } }); }
    pm.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), quarter * Math.PI / 2), new THREE.Vector3(1, sy, 1)).multiply(new THREE.Matrix4().makeTranslation(-t.ctr.x, -t.floor, -t.ctr.z));
    bInst[key].add(pm); const pivot = null;
    pv.compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), quarter * Math.PI / 2), new THREE.Vector3(1, sy, 1));
    bRec.push({ key, m: pm.clone(), lm: pv.clone(), x, z });
    const c = Math.round(Math.cos(quarter * Math.PI / 2)), s = Math.round(Math.sin(quarter * Math.PI / 2));
    let topMax = 0;
    for (const b of t.boxes) {
      const pts = [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]].map(([px, pz]) => [x + px * c + pz * s, z - px * s + pz * c]);
      const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
      const bb = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs), h: b.top * sy, kind };
      bb.cx = (bb.minX + bb.maxX) / 2; bb.cz = (bb.minZ + bb.maxZ) / 2; addBox(bb); topMax = Math.max(topMax, bb.h);
    }
    return { pivot, top: topMax, size: t.size };
  }

  // ---------- ground: scanned asphalt, pavements, road markings ----------
  const asphalt = texMat('asphalt_02', N * CELL / 6, .85), pave = texMat('concrete_pavement_02', 6, .8), grass = new THREE.MeshStandardMaterial({ color: 0x3b5e2c, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL + 60, N * CELL + 60), asphalt); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 1 })); outer.rotation.x = -Math.PI / 2; outer.position.set(-2500 + HALF, -.05, 0); scene.add(outer);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 2600), new THREE.MeshStandardMaterial({ color: 0x1c3341, roughness: .05, metalness: .5 })); water.rotation.x = -Math.PI / 2; water.position.set(HALF + 800, -1.2, 0); scene.add(water);
  const paveG = new THREE.BoxGeometry(BLOCK + 6, .16, BLOCK + 6), paveIM = new THREE.InstancedMesh(paveG, pave, N * N); paveIM.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { m4.makeTranslation(-HALF + i * CELL + CELL / 2, .08, -HALF + j * CELL + CELL / 2); paveIM.setMatrixAt(i * N + j, m4); }
  scene.add(paveIM);
  const lineM = new THREE.MeshStandardMaterial({ color: 0xdedbd0, roughness: .7 }), dash = new THREE.BoxGeometry(.18, .02, 3);
  const dashes = new THREE.InstancedMesh(dash, lineM, (N + 1) * 2 * Math.ceil(N * CELL / 7)); let dn = 0;
  for (let k = 0; k <= N; k++) { const p = -HALF + k * CELL;
    for (let s = -HALF; s < HALF; s += 7) { m4.makeTranslation(p, .02, s); dashes.setMatrixAt(dn++, m4); m4.compose(new THREE.Vector3(s, .02, p), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), sv); dashes.setMatrixAt(dn++, m4); } }
  dashes.count = dn; scene.add(dashes);

  // ---------- districts ----------
  const towers = ['glass_spire', 'deco_meridian', 'twist_lattice', 'slab_exchange', 'brutal_kestrel'].filter(k => LIB[k]);
  // small, dense New Harbor: Northside streets, the harbour on the east, the tower skyline along the south edge
  const MARKET = [2, 3], LAB = [1, 1], PARK = [3, 5];
  let towerI = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = -HALF + i * CELL + CELL / 2, cz = -HALF + j * CELL + CELL / 2, h = BLOCK / 2;
    if (i === MARKET[0] && j === MARKET[1]) { landmarks.market = new THREE.Vector3(cx, 0, cz); continue; }
    if (i === PARK[0] && j === PARK[1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, .3, BLOCK), grass); p.position.set(cx, .2, cz); scene.add(p); landmarks.park = new THREE.Vector3(cx, 0, cz); continue; }
    if (i === LAB[0] && j === LAB[1]) { const r = place('okafor_lab', cx, cz, 0, 1, 'lab'); landmarks.lab = new THREE.Vector3(cx, r ? r.top : 12, cz); continue; }
    if (i === N - 1) { place('warehouse', cx, cz, 1, 1, 'warehouse'); continue; }
    if (j === 0 && towers.length) { place(towers[towerI++ % towers.length], cx, cz, (i + 2) % 4, R(.85, 1.1), 'glass'); continue; }
    if (j >= 1) {           // Northside: terrace rows facing the streets, shops on corners, the odd council tower
      const ts = template('terrace'); const tw = ts ? ts.size.x : 21, td = ts ? ts.size.z : 12;
      for (const [quarter, ox, oz] of [[0, -tw / 2 - .5, h - td / 2], [0, tw / 2 + .5, h - td / 2], [2, -tw / 2 - .5, -h + td / 2], [2, tw / 2 + .5, -h + td / 2]]) place('terrace', cx + ox, cz + oz, quarter, 1, 'terrace');
      if ((i + j) % 3 === 0) place('council_tower', cx, cz, (i % 2) * 2, R(.85, 1.15), 'tower');
      else { place((i + j) % 2 ? 'corner_shop' : 'pub', cx - h + 7, cz, 3, 1, 'shop'); place((i + j) % 2 ? 'pub' : 'corner_shop', cx + h - 7, cz, 1, 1, 'shop'); }
      continue;
    }
    if (i >= 2 && i <= 6 && j >= 1 && j <= 4 && towers.length) { place(towers[towerI++ % towers.length], cx, cz, (i + j) % 4, R(.8, 1.12), 'glass'); continue; }
    place('office', cx, cz, (i * 3 + j) % 4, R(.9, 1.5), 'office');
  }
  if (!landmarks.lab) landmarks.lab = new THREE.Vector3(0, 20, 0);
  for (const b of Object.values(bInst)) b && b.flush();
  // ---------- distance LOD: far buildings become their massing boxes (fog hides the swap) ----------
  const LOD_D = Q.lod || 220, LODC = { terrace: 0x7b4b3c, council_tower: 0x9a968c, corner_shop: 0x7d5040, pub: 0x6b3e33, office: 0x8a857c, warehouse: 0x6d6a64, okafor_lab: 0x8c8c8c };
  const lodInst = {};
  // far-building material: world-space window grid (floors 3.8 m, bays 3.2 m), darker roofs, lit windows at night
  function lodMaterial(col, glassy) {
    const m = new THREE.MeshStandardMaterial({ color: col, roughness: glassy ? .35 : .85, metalness: glassy ? .35 : 0 });
    m.onBeforeCompile = sh => {
      sh.uniforms.uNight = night;   // shared with the glass shader (assigned before first render)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLW; varying vec3 vLN;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 lw = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nlw = instanceMatrix * lw;\n#endif\nvLW = (modelMatrix * lw).xyz; vLN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLW; varying vec3 vLN; uniform float uNight;\nfloat lh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float roof = step(.7, abs(vLN.y));
          float u = abs(vLN.x) > .5 ? vLW.z : vLW.x;
          vec2 g = vec2(fract(u / 3.2), fract(vLW.y / 3.8));
          float win = (1.0 - roof) * step(.18, g.x) * step(g.x, .86) * step(.22, g.y) * step(g.y, .84) * step(2.0, vLW.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09,.11,.14) + diffuseColor.rgb * ${glassy ? '.35' : '.12'}, win * ${glassy ? '.9' : '.75'});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.16,.17), roof);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 cellL = floor(vec3(vLW.x / 3.2, vLW.y / 3.8, vLW.z / 3.2));
          totalEmissiveRadiance += uNight * win * step(.45, lh(cellL)) * vec3(1.0,.8,.55) * 1.4;`);
    };
    return m;
  }
  for (const key of Object.keys(bInst)) {
    const t = template(key); if (!t || !bInst[key]) continue;
    const geos = t.boxes.map(b => { const g = new THREE.BoxGeometry(b.maxX - b.minX, b.top - (b.base || 0), b.maxZ - b.minZ); g.translate((b.minX + b.maxX) / 2, b.top / 2, (b.minZ + b.maxZ) / 2); return g; });
    const merged = mergeGeometries(geos); if (!merged) continue;
    const im = new THREE.InstancedMesh(merged, lodMaterial(LODC[key] ?? 0x8a96a4, !LODC[key]), 260);
    im.count = 0; im.frustumCulled = false; im.receiveShadow = true; scene.add(im); lodInst[key] = im;
  }
  let lodT = 0;
  function updateLOD(player, dt) {
    lodT -= dt; if (lodT > 0) return; lodT = .4;
    const nN = {}, nF = {};
    for (const r of bRec) {
      const far = Math.hypot(r.x - player.x, r.z - player.z) > LOD_D && lodInst[r.key];
      if (far) { const k = nF[r.key] = (nF[r.key] || 0); lodInst[r.key].setMatrixAt(k, r.lm); nF[r.key] = k + 1; }
      else { const k = nN[r.key] = (nN[r.key] || 0); bInst[r.key].set(k, r.m); nN[r.key] = k + 1; }
    }
    for (const key of Object.keys(bInst)) { const b = bInst[key]; if (!b) continue; for (const im of b.parts) im.count = nN[key] || 0; b.flush();
      const l = lodInst[key]; if (l) { l.count = nF[key] || 0; l.instanceMatrix.needsUpdate = true; } }
  }

  // ---------- Fulton Market: stalls + Lina's lock-up ----------
  const stallSpots = [];
  const stalls = instancer(scene, 'MarketStall', 16);
  if (stalls) for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) { const x = landmarks.market.x - 18 + b * 12, z = landmarks.market.z - 14 + a * 14; m4.makeTranslation(x, .16, z); stalls.add(m4); stallSpots.push(new THREE.Vector3(x, 0, z)); }
  stalls && stalls.flush();
  let shutterMesh = null; const lock = LIB.Lockup_Shutter ? LIB.Lockup_Shutter.scene.clone(true) : null;
  const lockPos = new THREE.Vector3(landmarks.market.x + 20, .16, landmarks.market.z + 22);
  if (lock) { lock.position.copy(lockPos); scene.add(lock); lock.traverse(o => { if (o.isMesh && /shutter/i.test(o.name)) shutterMesh = o; }); }
  shutterMesh = shutterMesh || new THREE.Object3D();
  addBox({ minX: lockPos.x - 1.7, maxX: lockPos.x + 1.7, minZ: lockPos.z - .2, maxZ: lockPos.z + .2, h: 3, kind: 'lockup', cx: lockPos.x, cz: lockPos.z });
  landmarks.shutter = { mesh: shutterMesh, pos: lockPos.clone().add(new THREE.Vector3(0, 0, -1.4)) };

  // ---------- street furniture (scanned props, instanced) ----------
  const lamps = instancer(scene, 'ph_street_lamp_01', 720), benches = instancer(scene, 'ph_painted_wooden_bench', 120), bins = instancer(scene, 'ph_metal_trash_can', 160),
    boxes = instancer(scene, 'ph_utility_box_01', 80), planters = instancer(scene, 'ph_planter_box_01', 80), bags = instancer(scene, 'ph_trashbag', 400), beacons = instancer(scene, 'BelishaBeacon', 80);
  const lampLights = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) {
    const x = -HALF + i * CELL, z = -HALF + j * CELL + CELL / 2;
    for (const [px, pz, ry] of [[x - STREET / 2 - 1.2, z - 14, Math.PI / 2], [x + STREET / 2 + 1.2, z + 14, -Math.PI / 2]]) {
      m4.compose(new THREE.Vector3(px, .16, pz), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), sv); lamps && lamps.add(m4); lampLights.push(new THREE.Vector3(px, 4.2, pz));
      m4.compose(new THREE.Vector3(pz, .16, px), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry + Math.PI / 2), sv); lamps && lamps.add(m4);
    }
    if (Math.random() < .5) { m4.compose(new THREE.Vector3(x + STREET / 2 + 1.6, .16, z + R(-10, 10)), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), sv); benches && benches.add(m4); }
    if (Math.random() < .6) { m4.makeTranslation(x - STREET / 2 - 1.5, .16, z + R(-20, 20)); bins && bins.add(m4); }
    if (Math.random() < .3) { m4.makeTranslation(x + STREET / 2 + 1.4, .16, z + R(-20, 20)); boxes && boxes.add(m4); }
    if (Math.random() < .35) { m4.makeTranslation(x - STREET / 2 - 1.8, .16, z + R(-20, 20)); planters && planters.add(m4); }
    if (Math.random() < .4) for (let k = 0; k < 3; k++) { m4.compose(new THREE.Vector3(x + STREET / 2 + 1.6 + R(-.4, .4), .16, z + 22 + R(-.6, .6)), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R(0, 6)), sv); bags && bags.add(m4); }
    if (z > HALF * .18 && Math.random() < .5) for (const sx of [-1, 1]) { m4.makeTranslation(x + sx * (STREET / 2 + 1), .16, z + CELL / 2 - 4); beacons && beacons.add(m4); }
  }
  [lamps, benches, bins, boxes, planters, bags, beacons].forEach(x => x && x.flush());
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc58a, emissiveIntensity: 0 });
  const glowIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), lampMat, lampLights.length);
  lampLights.forEach((p, k) => { m4.makeTranslation(p.x, p.y, p.z); glowIM.setMatrixAt(k, m4); }); scene.add(glowIM);

  // ---------- traffic: buses, cabs, cars (UK: drive on the left) ----------
  const fleet = [['Bus_DoubleDecker', Q.traffic * 12 | 0, 12], ['cab_hq', Q.traffic * 24 | 0, 10], ['Car_Hatchback', Q.traffic * 40 | 0, 12]].filter(f => LIB[f[0]]);
  const vehicles = [];
  for (const [key, count, sp] of fleet) {
    const ins = instancer(scene, key, count); if (!ins) continue;
    for (let k = 0; k < count; k++) {
      const axis = Math.random() < .5 ? 0 : 1, dir = Math.random() < .5 ? 1 : -1, line = (Math.random() * (N + 1)) | 0;
      const off = -HALF + line * CELL + (axis === 0 ? (dir > 0 ? 4 : -4) : (dir > 0 ? -4 : 4));
      vehicles.push({ ins, k: ins.add(new THREE.Matrix4()), axis, dir, off, t: R(-HALF, HALF), sp: sp * R(.8, 1.2) });
    }
  }
  const dmy = new THREE.Object3D();
  function updateTraffic(dt) {
    for (const v of vehicles) {
      v.t += v.sp * v.dir * dt; if (v.t > HALF) v.t -= 2 * HALF; if (v.t < -HALF) v.t += 2 * HALF;
      if (v.axis === 0) { dmy.position.set(v.t, 0, v.off); dmy.rotation.set(0, v.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); } else { dmy.position.set(v.off, 0, v.t); dmy.rotation.set(0, v.dir > 0 ? 0 : Math.PI, 0); }
      dmy.updateMatrix(); v.ins.set(v.k, dmy.matrix);
    }
    new Set(vehicles.map(v => v.ins)).forEach(i => i.flush());
  }

  // ---------- pedestrians: skinned MakeHuman crowd walking the pavements near the player ----------
  const pedKeys = Object.keys(LIB).filter(k => k.startsWith('npc'));
  const peds = [];
  for (let k = 0; k < Math.min(Q.peds || 10, 24); k++) {
    const c = cloneChar(pedKeys[k % pedKeys.length]); if (!c) break; c.root.traverse(o => { if (o.isMesh) o.castShadow = false; }); scene.add(c.root);
    peds.push({ c, i: 0, j: 0, s: Math.random(), sp: R(1.1, 1.6) * (Math.random() < .5 ? 1 : -1), ph: Math.random() * 6, placed: false });
  }
  let panicAt = null, panicT = 0;
  const per = 4 * (BLOCK + 4);
  function updatePeds(dt, t, player) {
    updateLOD(player, dt);
    panicT -= dt;
    for (const p of peds) {
      if (!p.placed || Math.hypot(p.wx - player.x, p.wz - player.z) > 90) {    // recycle near the player
        p.i = Math.max(0, Math.min(N - 1, cellOf(player.x) + ((Math.random() * 3) | 0) - 1)); p.j = Math.max(0, Math.min(N - 1, cellOf(player.z) + ((Math.random() * 3) | 0) - 1)); p.s = Math.random(); p.placed = true;
      }
      const cx = -HALF + p.i * CELL + CELL / 2, cz = -HALF + p.j * CELL + CELL / 2, hs = BLOCK / 2 + 1.6;
      let speed = p.sp; if (panicT > 0 && panicAt && Math.hypot(cx - panicAt.x, cz - panicAt.z) < 110) speed *= 3.2;
      p.s = (p.s + speed * dt / per + 1) % 1;
      const d = p.s * per, side = (d / (BLOCK + 4)) | 0, f = (d % (BLOCK + 4)) - hs; let x, z, yaw;
      if (side === 0) { x = cx + f; z = cz - hs; yaw = Math.PI / 2; } else if (side === 1) { x = cx + hs; z = cz + f; yaw = 0; } else if (side === 2) { x = cx - f; z = cz + hs; yaw = -Math.PI / 2; } else { x = cx - hs; z = cz - f; yaw = Math.PI; }
      if (speed < 0) yaw += Math.PI;
      p.wx = x; p.wz = z; p.c.root.position.set(x, .16, z); p.c.root.rotation.y = yaw;
      const dist = Math.hypot(x - player.x, z - player.z); p.c.root.visible = dist < 75;
      if (p.c.root.visible) { p.ph += dt * Math.abs(speed) * 3.6; p.c.rig.update(dt, Poses.locomotion(p.ph, Math.abs(speed) * 1.2), 12); }
    }
  }

  // ---------- queries ----------
  function near(x, z, r = 0) {
    const out = new Set();
    for (let i = cellOf(x - r - CELL / 2); i <= cellOf(x + r + CELL / 2); i++) for (let j = cellOf(z - r - CELL / 2); j <= cellOf(z + r + CELL / 2); j++) { const l = grid.get(i * 1000 + j); if (l) l.forEach(b => out.add(b)); }
    return out;
  }
  function groundAt(x, z, y = 1e9) { let g = 0; for (const b of near(x, z)) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.h <= y + .05) g = Math.max(g, b.h); return g; }
  function rooftop(minD, maxD, from, maxH = 140) {
    const c = buildings.filter(b => { const d = Math.hypot(b.cx - from.x, b.cz - from.z); return d > minD && d < maxD && b.h < maxH && b.h > 8 && (b.maxX - b.minX) > 6; });
    const b = c.length ? pick(c) : buildings[0]; return new THREE.Vector3(b.cx, b.h, b.cz);
  }
  // office/flat windows light up at night ("interior mapping"-style per-floor variation on the curtain-wall glass)
  const night = { value: 0 };
  glassMats.forEach(m => {
    m.onBeforeCompile = sh => {
      sh.uniforms.uNight = night;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 sbW = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nsbW = instanceMatrix * sbW;\n#endif\nvWP = (modelMatrix * sbW).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uNight;\nfloat hh(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 cell=floor(vec3(vWP.x/3.2,vWP.y/3.8,vWP.z/3.2));float lit=step(.45,hh(cell));float warm=hh(cell+7.1);\ntotalEmissiveRadiance += uNight*lit*mix(vec3(1.0,.78,.5),vec3(.75,.85,1.0),step(.6,warm))*1.6;');
    };
    m.needsUpdate = true;
  });
  function setNight(f, wet) {
    night.value = f; lampMat.emissiveIntensity = f * 6;
    litMats.forEach(m => { m.userData.base ??= m.emissiveIntensity; m.emissiveIntensity = m.userData.base * (.25 + f * 1.2); });
    asphalt.roughness = .85 - wet * .55; pave.roughness = .8 - wet * .45;
  }
  return { buildings, near, groundAt, rooftop, landmarks, stallSpots, updateTraffic, updatePeds, setNight, materials: {}, panic(p) { panicAt = p.clone(); panicT = 12; } };
}
