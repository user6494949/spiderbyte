// New Harbor: British streets at ground level, an American-scale skyline downtown.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BLOCK = 52, STREET = 22, N = 12, CELL = BLOCK + STREET, HALF = (N * CELL) / 2;
const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];

// ---------- procedural textures ----------
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function noise(g, w, h, a, n = 4000) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }

// facade texture + matching night-window emissive mask. cols x rows windows per tile.
function facade({ w = 512, h = 512, cols, rows, wall, draw, litChance = .35, glass = false }) {
  const [c, g] = canvas(w, h), [e, ge] = canvas(w, h);
  draw.wall(g, w, h); ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  const cw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = k * cw, y = r * rh;
    draw.win(g, x, y, cw, rh, r);
    if (Math.random() < litChance) {
      const warm = Math.random() < .7;
      ge.fillStyle = warm ? `rgb(255,${190 + R(0, 40) | 0},${110 + R(0, 50) | 0})` : 'rgb(200,225,255)';
      const [ix, iy, iw, ih] = draw.rect(x, y, cw, rh);
      ge.globalAlpha = R(.5, 1); ge.fillRect(ix, iy, iw, ih); ge.globalAlpha = 1;
    }
  }
  return { map: tex(c), emissive: tex(e) };
}

function makeMaterials(envIntensity) {
  const M = {};
  // Northside terraces: London stock brick, white sash windows (texture = 24m x 12m, 4 houses x 4 floors)
  const terr = facade({ cols: 8, rows: 4, draw: {
    wall(g, w, h) {
      g.fillStyle = '#8a5a44'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) for (let x = ((y / 8) % 2) * 9; x < w; x += 18) {
        const v = R(-18, 18); g.fillStyle = `rgb(${138 + v},${88 + v * .7},${66 + v * .5})`; g.fillRect(x, y, 16, 6);
      }
      noise(g, w, h, .12);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#e9e4da'; g.fillRect(0, i * 128 + 120, w, 5); } // string courses
    },
    rect: (x, y, cw, rh) => [x + cw * .28, y + rh * .2, cw * .44, rh * .6],
    win(g, x, y, cw, rh, r) {
      const [ix, iy, iw, ih] = [x + cw * .28, y + rh * .2, cw * .44, rh * .6];
      g.fillStyle = '#f1eee6'; g.fillRect(ix - 4, iy - 4, iw + 8, ih + 8);
      g.fillStyle = '#1c2330'; g.fillRect(ix, iy, iw, ih);
      g.fillStyle = '#f1eee6'; g.fillRect(ix, iy + ih / 2 - 2, iw, 4); g.fillRect(ix + iw / 2 - 1, iy, 2, ih);
      if (r === 3) { g.fillStyle = '#2a1d16'; g.fillRect(x + cw * .05, y + rh * .1, cw * .18, rh * .9); } // ground floor doors
    } }, litChance: .3 });
  M.terrace = new THREE.MeshStandardMaterial({ map: terr.map, emissiveMap: terr.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: .92 });
  M.terrace.userData = { u: 24, v: 12 };

  // Council tower blocks: concrete panels, balconies (texture = 16m x 12m)
  const tower = facade({ cols: 4, rows: 4, draw: {
    wall(g, w, h) { g.fillStyle = '#9b9a94'; g.fillRect(0, 0, w, h); noise(g, w, h, .15, 6000);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#7d7c77'; g.fillRect(0, i * 128, w, 3); } },
    rect: (x, y, cw, rh) => [x + cw * .12, y + rh * .18, cw * .76, rh * .5],
    win(g, x, y, cw, rh) {
      g.fillStyle = '#20262f'; g.fillRect(x + cw * .12, y + rh * .18, cw * .76, rh * .5);
      g.fillStyle = '#c9c6bd'; g.fillRect(x + cw * .05, y + rh * .72, cw * .9, rh * .2); // balcony slab
      g.fillStyle = '#5f5e5a'; for (let k = 0; k < 10; k++) g.fillRect(x + cw * .05 + k * cw * .09, y + rh * .72, 2, rh * .2);
    } }, litChance: .45 });
  M.tower = new THREE.MeshStandardMaterial({ map: tower.map, emissiveMap: tower.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: .95 });
  M.tower.userData = { u: 16, v: 12 };

  // Midtown offices: Portland-stone style (texture = 24m x 16m)
  const office = facade({ cols: 6, rows: 4, draw: {
    wall(g, w, h) { g.fillStyle = '#c8bfae'; g.fillRect(0, 0, w, h); noise(g, w, h, .1, 5000);
      for (let i = 0; i < 4; i++) { g.fillStyle = '#b3aa98'; g.fillRect(0, i * 128 + 124, w, 4); } },
    rect: (x, y, cw, rh) => [x + cw * .15, y + rh * .14, cw * .7, rh * .66],
    win(g, x, y, cw, rh) { const ix = x + cw * .15, iy = y + rh * .14, iw = cw * .7, ih = rh * .66;
      const gr = g.createLinearGradient(0, iy, 0, iy + ih); gr.addColorStop(0, '#3c4a5c'); gr.addColorStop(1, '#1a222d');
      g.fillStyle = gr; g.fillRect(ix, iy, iw, ih); g.fillStyle = '#8e8676'; g.fillRect(ix + iw / 2 - 2, iy, 4, ih); }
  }, litChance: .4 });
  M.office = new THREE.MeshStandardMaterial({ map: office.map, emissiveMap: office.emissive, emissive: 0xffffff, emissiveIntensity: 0, roughness: .8 });
  M.office.userData = { u: 24, v: 16 };

  // Downtown glass curtain wall (texture = 24m x 32m): reflective
  const glass = facade({ cols: 8, rows: 8, draw: {
    wall(g, w, h) { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#5f7a90'); gr.addColorStop(1, '#2d4256');
      g.fillStyle = gr; g.fillRect(0, 0, w, h); },
    rect: (x, y, cw, rh) => [x + 2, y + 2, cw - 4, rh - 4],
    win(g, x, y, cw, rh) { g.strokeStyle = '#9fb0bd'; g.lineWidth = 3; g.strokeRect(x, y, cw, rh);
      g.fillStyle = `rgba(255,255,255,${R(0, .08)})`; g.fillRect(x + 2, y + 2, cw - 4, rh - 4); }
  }, litChance: .3 });
  M.glass = new THREE.MeshStandardMaterial({ map: glass.map, emissiveMap: glass.emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughness: .08, metalness: .85, envMapIntensity: envIntensity });
  M.glass.userData = { u: 24, v: 32 };

  // Warehouses at the docks (corrugated metal)
  const [wc, wg] = canvas(256, 256); wg.fillStyle = '#5d6b70'; wg.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) { wg.fillStyle = x % 16 ? '#6b7a80' : '#505c61'; wg.fillRect(x, 0, 4, 256); } noise(wg, 256, 256, .15);
  M.warehouse = new THREE.MeshStandardMaterial({ map: tex(wc), roughness: .6, metalness: .5 }); M.warehouse.userData = { u: 12, v: 12 };

  const [rc, rg] = canvas(256, 256); rg.fillStyle = '#4a4c50'; rg.fillRect(0, 0, 256, 256); noise(rg, 256, 256, .2, 8000);
  M.roof = new THREE.MeshStandardMaterial({ map: tex(rc), roughness: .95 });
  M.trim = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: .8 });
  M.metal = new THREE.MeshStandardMaterial({ color: 0x8a9096, roughness: .45, metalness: .7 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: .7 });

  // asphalt
  const [ac, ag] = canvas(512, 512); ag.fillStyle = '#2b2d31'; ag.fillRect(0, 0, 512, 512); noise(ag, 512, 512, .18, 30000);
  for (let i = 0; i < 18; i++) { ag.strokeStyle = 'rgba(0,0,0,.25)'; ag.lineWidth = R(1, 3); ag.beginPath(); let x = R(0, 512), y = R(0, 512); ag.moveTo(x, y); for (let k = 0; k < 6; k++) { x += R(-40, 40); y += R(-40, 40); ag.lineTo(x, y); } ag.stroke(); }
  const at = tex(ac); at.repeat.set(N * CELL / 16, N * CELL / 16);
  M.asphalt = new THREE.MeshStandardMaterial({ map: at, roughness: .9 });
  const [pc, pg] = canvas(256, 256); pg.fillStyle = '#a29e96'; pg.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) { const v = R(-12, 12); pg.fillStyle = `rgb(${160 + v},${156 + v},${148 + v})`; pg.fillRect(x + 1, y + 1, 30, 30); }
  noise(pg, 256, 256, .12);
  M.pavement = new THREE.MeshStandardMaterial({ map: tex(pc), roughness: .85 });
  M.paint = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: .7 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xd9b51c, roughness: .7 });
  M.grass = new THREE.MeshStandardMaterial({ color: 0x3b5e2c, roughness: 1 });
  return M;
}

// Box with UVs scaled to real metres so textures don't stretch.
function box(w, h, d, x, y, z, uS = 10, vS = 10, uOff = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f === 2 || f === 3) { uv.setXY(i, .02 + uv.getX(i) * .02, .02 + uv.getY(i) * .02); continue; }
    const span = f < 2 ? d : w;
    uv.setXY(i, uv.getX(i) * span / uS + uOff, uv.getY(i) * h / vS);
  }
  g.translate(x, y, z); return g;
}

function signTexture(text, bg, fg) {
  const [c, g] = canvas(512, 96); g.fillStyle = bg; g.fillRect(0, 0, 512, 96);
  g.fillStyle = fg; g.font = 'bold 54px "Chakra Petch", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50); return tex(c);
}
// Made-up shop names only.
const SHOPS = [['CHICKEN KINGDOM', '#c0262d', '#ffd23f'], ["MO'S MINI MART", '#1d4e89', '#ffffff'], ['CRUMBS BAKERY', '#f3e2c1', '#5a3418'],
  ['LUCKY STAR KEBAB', '#141414', '#f6c90e'], ['THE RUSTY ANCHOR', '#18332a', '#e2c57a'], ['NORTHSIDE LAUNDERETTE', '#e8eef2', '#1f6fb2'],
  ['PATEL & SONS NEWS', '#7a1f2b', '#ffffff'], ['FADEZ BARBERS', '#101010', '#d6d6d6'], ['PERI PALACE', '#f2f2f2', '#c7232a'],
  ['QUICK FIX PHONES', '#ffcc00', '#111111'], ['DAILY CAFF', '#2d5a3d', '#fff4d6'], ['SUNRISE OFF LICENCE', '#3a1c58', '#ffd700']];

export function buildCity(scene, Q) {
  const M = makeMaterials(Q.env);
  const geos = { terrace: [], tower: [], office: [], glass: [], warehouse: [], roof: [], trim: [], metal: [], dark: [], pavement: [], paint: [], yellow: [], grass: [] };
  const buildings = [], grid = new Map(), landmarks = {};
  const cellKey = (i, j) => i * 1000 + j;
  const cellOf = v => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
  function addB(minX, maxX, minZ, maxZ, h, kind) {
    const b = { minX, maxX, minZ, maxZ, h, kind, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
    buildings.push(b);
    for (let i = cellOf(minX - 2); i <= cellOf(maxX + 2); i++) for (let j = cellOf(minZ - 2); j <= cellOf(maxZ + 2); j++) {
      const k = cellKey(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
    }
    return b;
  }
  function solid(mat, w, h, d, x, z, baseY = 0, uOff = Math.floor(R(0, 4)) * .25) {
    const m = M[mat].userData; geos[mat].push(box(w, h, d, x, baseY + h / 2, z, m.u, m.v, uOff));
    // roof slab + parapet
    geos.roof.push(box(w - .3, .3, d - .3, x, baseY + h + .15, z));
    const p = .5; geos.trim.push(box(w + .2, p, .35, x, baseY + h + p / 2, z - d / 2), box(w + .2, p, .35, x, baseY + h + p / 2, z + d / 2),
      box(.35, p, d, x - w / 2, baseY + h + p / 2, z), box(.35, p, d, x + w / 2, baseY + h + p / 2, z));
  }
  function rooftopProps(x, z, w, d, top, style) {
    const n = (w * d / 260) | 0;
    for (let i = 0; i < Math.min(n, 4); i++) {
      const px = x + R(-w / 2 + 3, w / 2 - 3), pz = z + R(-d / 2 + 3, d / 2 - 3);
      if (style === 'tank') { const t = new THREE.CylinderGeometry(1.8, 1.8, 3.4, 12); t.translate(px, top + 3.6, pz); geos.dark.push(t);
        for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) geos.metal.push(box(.2, 2, .2, px + ox * 1.2, top + 1, pz + oz * 1.2)); }
      else geos.metal.push(box(R(2, 4), R(1.2, 2), R(2, 3), px, top + 1, pz));
    }
    if (style === 'antenna') { const a = new THREE.CylinderGeometry(.15, .3, R(10, 24), 6); a.translate(x, top + 8, z); geos.metal.push(a); }
  }

  const marketBlock = [3, 8], labBlock = [6, 4], parkBlock = [4, 3];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const cx = -HALF + i * CELL + CELL / 2, cz = -HALF + j * CELL + CELL / 2;
    geos.pavement.push(box(BLOCK + 6, .18, BLOCK + 6, cx, .09, cz, 4, 4));
    // kerb stones
    const isLab = i === labBlock[0] && j === labBlock[1];
    const district = isLab ? 'midtown' : i === N - 1 ? 'docks' : cz > HALF * .18 ? 'northside' : (Math.abs(cx) < HALF * .5 && cz > -HALF * .8) ? 'downtown' : 'midtown';
    const half = BLOCK / 2;
    if (i === marketBlock[0] && j === marketBlock[1]) { // Fulton Market
      landmarks.market = new THREE.Vector3(cx, 0, cz); continue;
    }
    if (i === parkBlock[0] && j === parkBlock[1]) { geos.grass.push(box(BLOCK, .3, BLOCK, cx, .2, cz)); landmarks.park = new THREE.Vector3(cx, 0, cz); continue; }
    if (district === 'northside') {
      // terraces along the four edges + a council tower block in some blocks
      const depth = 10, hgt = R(9.5, 12.5) | 0;
      for (const s of [-1, 1]) {
        solid('terrace', BLOCK - 2, hgt, depth, cx, cz + s * (half - depth / 2 - 1));
        addB(cx - half + 1, cx + half - 1, cz + s * (half - 1) - (s > 0 ? depth : 0), cz + s * (half - 1) + (s < 0 ? depth : 0), hgt + .5, 'terrace');
        for (let k = -half + 4; k < half - 2; k += 6) geos.dark.push(box(.9, 1.6, 2.2, cx + k, hgt + .8, cz + s * (half - depth / 2 - 1))); // chimney stacks
      }
      if (Math.random() < .55) {
        const tw = R(16, 20), th = R(42, 72) | 0;
        solid('tower', tw, th, tw, cx, cz); addB(cx - tw / 2, cx + tw / 2, cz - tw / 2, cz + tw / 2, th + .5, 'tower');
        rooftopProps(cx, cz, tw, tw, th, 'box');
      } else {
        const sd = BLOCK - 2 * 10 - 6; solid('terrace', 10, hgt, sd, cx - half + 6, cz); solid('terrace', 10, hgt, sd, cx + half - 6, cz);
        addB(cx - half + 1, cx - half + 11, cz - sd / 2, cz + sd / 2, hgt + .5, 'terrace'); addB(cx + half - 11, cx + half - 1, cz - sd / 2, cz + sd / 2, hgt + .5, 'terrace');
      }
      // shopfronts with made-up names on the street side
      if (Math.random() < .7) {
        const [name, bg, fg] = pick(SHOPS);
        const sm = new THREE.MeshStandardMaterial({ map: signTexture(name, bg, fg), emissive: 0xffffff, emissiveMap: signTexture(name, bg, fg), emissiveIntensity: .25, roughness: .6 });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.4), sm); sign.position.set(cx + R(-12, 12), 3.6, cz + half + .05); scene.add(sign);
        landmarks.shops = (landmarks.shops || 0) + 1;
      }
    } else if (district === 'downtown') {
      const count = Math.random() < .5 ? 1 : 2;
      for (let k = 0; k < count; k++) {
        const w = count === 1 ? R(30, 42) : R(18, 22), d = count === 1 ? R(30, 42) : R(30, 42);
        const x = count === 1 ? cx : cx + (k ? 1 : -1) * (half / 2), z = cz;
        const dist = Math.hypot(cx, cz + HALF * .3) / HALF, tall = 1 - Math.min(1, dist * 1.4);
        let h = R(80, 120 + 170 * tall) | 0, base = 0, ww = w, dd = d;
        // setbacks
        const tiers = h > 150 ? 3 : 2;
        for (let t = 0; t < tiers; t++) {
          const th = t === tiers - 1 ? h - base : h * R(.45, .6) / (t + 1) | 0;
          solid('glass', ww, th, dd, x, z, base); addB(x - ww / 2, x + ww / 2, z - dd / 2, z + dd / 2, base + th + .5, t ? 'setback' : 'glass');
          base += th; ww *= .78; dd *= .78;
        }
        rooftopProps(x, z, ww, dd, base, 'antenna');
        if (h > 200 && !landmarks.spire) landmarks.spire = new THREE.Vector3(x, base, z);
      }
    } else if (district === 'docks') {
      const h = R(10, 16) | 0; solid('warehouse', BLOCK - 8, h, BLOCK - 14, cx, cz);
      addB(cx - half + 4, cx + half - 4, cz - half + 7, cz + half - 7, h + .5, 'warehouse');
    } else { // midtown
      const lab = i === labBlock[0] && j === labBlock[1];
      const parts = lab ? 1 : Math.random() < .4 ? 1 : 2;
      for (let k = 0; k < parts; k++) {
        const w = parts === 1 ? R(32, 44) : R(20, 23), d = R(26, 44), h = lab ? 46 : R(26, 92) | 0;
        const x = parts === 1 ? cx : cx + (k ? 1 : -1) * half / 2;
        solid('office', w, h, d, x, cz); addB(x - w / 2, x + w / 2, cz - d / 2, cz + d / 2, h + .5, 'office');
        rooftopProps(x, cz, w, d, h, lab ? 'antenna' : 'tank');
        if (lab) landmarks.lab = new THREE.Vector3(x, h + .5, cz);
      }
    }
  }

  if (!landmarks.lab) { const b = buildings.find(b => b.kind === 'office') || buildings[0]; landmarks.lab = new THREE.Vector3(b.cx, b.h, b.cz); }
  // ---- roads: centre lines, UK zebra crossings with belisha beacons in Northside ----
  for (let k = 0; k <= N; k++) {
    const p = -HALF + k * CELL;
    for (let s = -HALF; s < HALF; s += 6) { geos.paint.push(box(.25, .02, 3, p, .02, s + 1.5)); geos.paint.push(box(3, .02, .25, s + 1.5, .02, p)); }
  }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
    const x = -HALF + i * CELL, z = -HALF + j * CELL;
    if (z < HALF * .18 || Math.random() < .5) continue;
    for (let s = -STREET / 2 + 1; s < STREET / 2 - 1; s += 1.6) geos.paint.push(box(.8, .025, 3.2, x + s, .025, z + BLOCK / 2 - 4 + CELL / 2 - BLOCK / 2));
    for (const sx of [-STREET / 2 - 1, STREET / 2 + 1]) {
      geos.dark.push(box(.12, 3, .12, x + sx, 1.5, z + CELL / 2 - 4));
      const bb = new THREE.SphereGeometry(.28, 10, 8); bb.translate(x + sx, 3.1, z + CELL / 2 - 4); geos.yellow.push(bb);
    }
  }

  // ---- harbour: water, quay and cranes ----
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2200), new THREE.MeshStandardMaterial({ color: 0x1d3442, roughness: .06, metalness: .4, envMapIntensity: 1.3 }));
  water.rotation.x = -Math.PI / 2; water.position.set(HALF + 700 + 4, -1.2, 0); scene.add(water);
  for (let c = 0; c < 4; c++) {
    const x = HALF + 8, z = -HALF * .6 + c * 90;
    geos.yellow.push(box(1.2, 34, 1.2, x, 17, z - 6), box(1.2, 34, 1.2, x, 17, z + 6), box(46, 2, 2, x + 14, 35, z), box(5, 4, 14, x, 31, z));
  }

  // ---- ground ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL + 40, N * CELL + 40), M.asphalt);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(-3000 + HALF + 4, -.05, 0); scene.add(outer);

  // merge everything per material: a handful of draw calls for the whole city
  const meshes = [];
  for (const [k, list] of Object.entries(geos)) {
    if (!list.length) continue;
    const merged = mergeGeometries(list, false); list.forEach(g => g.dispose());
    const m = new THREE.Mesh(merged, M[k]); m.castShadow = !['paint', 'pavement', 'grass'].includes(k); m.receiveShadow = true;
    scene.add(m); meshes.push(m);
  }

  // ---- Fulton Market stalls ----
  const market = new THREE.Group(); scene.add(market);
  const awnings = [0xc0392b, 0x2e86de, 0x27ae60, 0xf39c12, 0x8e44ad];
  const stallSpots = [];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) {
    const x = landmarks.market.x - 18 + b * 12, z = landmarks.market.z - 14 + a * 14;
    const s = new THREE.Group(); s.position.set(x, 0, z);
    const table = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 3), M.dark); table.position.y = .5; s.add(table);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(6.6, .15, 3.6), new THREE.MeshStandardMaterial({ color: awnings[(a + b) % 5], roughness: .8 }));
    aw.position.y = 2.6; aw.rotation.x = .12; s.add(aw);
    for (const ox of [-3, 3]) for (const oz of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.6), M.metal); p.position.set(ox, 1.3, oz); s.add(p); }
    for (let f = 0; f < 10; f++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(.18, 6, 5), new THREE.MeshStandardMaterial({ color: pick([0xe74c3c, 0xf1c40f, 0x2ecc71, 0xe67e22]) })); fr.position.set(R(-2.6, 2.6), 1.15, R(-1.2, 1.2)); s.add(fr); }
    market.add(s); stallSpots.push(s.position.clone());
  }
  // Lina's family stall with the shutter lock-up behind it
  const lockup = new THREE.Group(); lockup.position.set(landmarks.market.x + 20, 0, landmarks.market.z + 20); market.add(lockup);
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 6), M.terrace); lockBody.position.y = 2; lockup.add(lockBody);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, .2), M.metal); shutter.position.set(0, 1.6, -3.1); lockup.add(shutter);
  addB(lockup.position.x - 4, lockup.position.x + 4, lockup.position.z - 3, lockup.position.z + 3, 4.2, 'lockup');
  landmarks.shutter = { mesh: shutter, pos: new THREE.Vector3(lockup.position.x, 0, lockup.position.z - 4) };

  // ---- street lamps (instanced) ----
  const lampPos = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) {
    const p = -HALF + i * CELL, q = -HALF + j * CELL + CELL / 2;
    lampPos.push([p - STREET / 2 - .6, q], [q, p - STREET / 2 - .6]);
  }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.1, .14, 7, 6), M.dark, lampPos.length);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffc58a, emissiveIntensity: 0 });
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .25, 1.4), lampMat, lampPos.length);
  const mtx = new THREE.Matrix4();
  lampPos.forEach(([x, z], k) => { mtx.makeTranslation(x, 3.5, z); pole.setMatrixAt(k, mtx); mtx.makeTranslation(x, 7, z); head.setMatrixAt(k, mtx); });
  scene.add(pole, head);

  // ---- trees: Northside streets + the park ----
  const treePos = [];
  for (let k = 0; k < 160; k++) {
    const i = (Math.random() * N) | 0, j = ((Math.random() * N * .4) | 0) + Math.ceil(N * .6);
    if (j >= N) continue;
    const cx = -HALF + i * CELL + CELL / 2, cz = -HALF + j * CELL + CELL / 2;
    treePos.push([cx + R(-BLOCK / 2, BLOCK / 2), cz + BLOCK / 2 + 1.6]);
  }
  for (let k = 0; k < 40; k++) treePos.push([landmarks.park.x + R(-22, 22), landmarks.park.z + R(-22, 22)]);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.18, .28, 4, 6), new THREE.MeshStandardMaterial({ color: 0x4a3626 }), treePos.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshStandardMaterial({ color: 0x3f6b33, roughness: .9, flatShading: true }), treePos.length);
  treePos.forEach(([x, z], k) => { const s = R(.8, 1.3); mtx.makeScale(s, s, s).setPosition(x, 2 * s, z); trunk.setMatrixAt(k, mtx); mtx.makeScale(s, s * R(.9, 1.3), s).setPosition(x, 5 * s, z); crown.setMatrixAt(k, mtx); });
  trunk.castShadow = crown.castShadow = true; scene.add(trunk, crown);

  // ---- traffic: red double-deckers, black cabs, cars (UK: drive on the left) ----
  function vehicleGeo(parts) {
    const list = parts.map(([w, h, d, x, y, z, col]) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z);
      const c = new THREE.Color(col), arr = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < arr.length; i += 3) c.toArray(arr, i);
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return g; });
    return mergeGeometries(list);
  }
  const vMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .4 });
  const busG = vehicleGeo([[2.5, 2.1, 10.4, 0, 1.45, 0, 0xc4161c], [2.5, 1.9, 10.4, 0, 3.45, 0, 0xc4161c], [2.52, .9, 9.6, 0, 2.0, 0, 0x151b22], [2.52, .9, 9.6, 0, 3.7, 0, 0x151b22],
    [2.3, .12, 10.2, 0, 4.45, 0, 0xd9d9d9], [1.6, .3, .1, 0, 1.2, 5.22, 0xfff3c4]]);
  const cabG = vehicleGeo([[1.9, .9, 4.6, 0, .75, 0, 0x111111], [1.7, .75, 2.6, 0, 1.55, -.2, 0x111111], [1.72, .5, 2.4, 0, 1.6, -.2, 0x1b232c], [.5, .18, .3, 0, 2, -.2, 0xffb000], [1.4, .2, .1, 0, .8, 2.31, 0xfff3c4]]);
  const carG = vehicleGeo([[1.85, .8, 4.3, 0, .7, 0, 0xffffff], [1.65, .65, 2.3, 0, 1.4, -.2, 0xffffff], [1.67, .45, 2.1, 0, 1.42, -.2, 0x1b232c], [1.4, .2, .1, 0, .75, 2.16, 0xfff3c4]]);
  const counts = { bus: Q.traffic * 14 | 0, cab: Q.traffic * 30 | 0, car: Q.traffic * 60 | 0 };
  const vehicles = [];
  const carCols = [0x9aa3ad, 0x2d3e50, 0xe9e9e9, 0x1c1c1c, 0x7f1d1d, 0x2b5d8a, 0x4b5320, 0xc9c1b0];
  const fleets = [['bus', busG, 14], ['cab', cabG, 9], ['car', carG, 12]].map(([type, g, sp]) => {
    const im = new THREE.InstancedMesh(g, vMat, counts[type]); im.castShadow = true; scene.add(im);
    for (let k = 0; k < counts[type]; k++) {
      const axis = Math.random() < .5 ? 0 : 1, dir = Math.random() < .5 ? 1 : -1, line = (Math.random() * (N + 1)) | 0;
      // left-hand traffic: lane offset depends on direction
      const off = -HALF + line * CELL + (axis === 0 ? (dir > 0 ? 4 : -4) : (dir > 0 ? -4 : 4));
      vehicles.push({ im, k, axis, dir, off, t: R(-HALF, HALF), sp: sp * R(.8, 1.2) });
      if (type === 'car') im.setColorAt(k, new THREE.Color(pick(carCols)));
    }
    return im;
  });
  const dummy = new THREE.Object3D();
  function updateTraffic(dt) {
    for (const v of vehicles) {
      v.t += v.sp * v.dir * dt; if (v.t > HALF) v.t -= 2 * HALF; if (v.t < -HALF) v.t += 2 * HALF;
      if (v.axis === 0) { dummy.position.set(v.t, 0, v.off); dummy.rotation.set(0, v.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0); }
      else { dummy.position.set(v.off, 0, v.t); dummy.rotation.set(0, v.dir > 0 ? 0 : Math.PI, 0); }
      dummy.updateMatrix(); v.im.setMatrixAt(v.k, dummy.matrix);
    }
    fleets.forEach(f => f.instanceMatrix.needsUpdate = true);
  }

  // ---- pedestrians walking round the blocks ----
  const pc = Q.peds | 0;
  const pedBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.24, 1.05, 3, 8), new THREE.MeshStandardMaterial({ roughness: .9 }), pc);
  const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshStandardMaterial({ roughness: .7 }), pc);
  const peds = [];
  const clothes = [0x2c3e50, 0x7f8c8d, 0x8e2b2b, 0x1f3a5f, 0x3d3d3d, 0xbdbdbd, 0x6b4f2a, 0x0f5132, 0xd35400];
  const skins = [0xf1c8a8, 0xd9a47e, 0xa86b44, 0x6e4329, 0xe8b996];
  for (let k = 0; k < pc; k++) {
    peds.push({ i: (Math.random() * N) | 0, j: (Math.random() * N) | 0, s: Math.random(), sp: R(1.1, 1.7) * (Math.random() < .5 ? 1 : -1), ph: Math.random() * 6 });
    pedBody.setColorAt(k, new THREE.Color(pick(clothes))); pedHead.setColorAt(k, new THREE.Color(pick(skins)));
  }
  pedBody.castShadow = true; scene.add(pedBody, pedHead);
  const per = 4 * (BLOCK + 4);
  let panicAt = null, panicT = 0;
  function updatePeds(dt, t) {
    panicT -= dt;
    for (let k = 0; k < pc; k++) {
      const p = peds[k], cx = -HALF + p.i * CELL + CELL / 2, cz = -HALF + p.j * CELL + CELL / 2, hs = BLOCK / 2 + 2;
      let speed = p.sp;
      if (panicT > 0 && panicAt && Math.hypot(cx - panicAt.x, cz - panicAt.z) < 90) speed *= 3.2;
      p.s = (p.s + speed * dt / per + 1) % 1;
      let d = p.s * per, x, z, side = (d / (BLOCK + 4)) | 0, f = (d % (BLOCK + 4)) - hs;
      if (side === 0) { x = cx + f; z = cz - hs; } else if (side === 1) { x = cx + hs; z = cz + f; } else if (side === 2) { x = cx - f; z = cz + hs; } else { x = cx - hs; z = cz - f; }
      const bob = Math.abs(Math.sin(t * 7 * Math.abs(speed) + p.ph)) * .05;
      mtx.makeTranslation(x, .18 + .77 + bob, z); pedBody.setMatrixAt(k, mtx);
      mtx.makeTranslation(x, .18 + 1.68 + bob, z); pedHead.setMatrixAt(k, mtx);
    }
    pedBody.instanceMatrix.needsUpdate = pedHead.instanceMatrix.needsUpdate = true;
  }

  // ---- queries ----
  function near(x, z, r = 0) {
    const out = new Set();
    for (let i = cellOf(x - r - CELL / 2); i <= cellOf(x + r + CELL / 2); i++) for (let j = cellOf(z - r - CELL / 2); j <= cellOf(z + r + CELL / 2); j++) {
      const l = grid.get(cellKey(i, j)); if (l) l.forEach(b => out.add(b));
    }
    return out;
  }
  function groundAt(x, z, y = 1e9) { let g = 0; for (const b of near(x, z)) if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.h <= y + .05) g = Math.max(g, b.h); return g; }
  function rooftop(minD, maxD, from, maxH = 140) {
    const c = buildings.filter(b => { const d = Math.hypot(b.cx - from.x, b.cz - from.z); return d > minD && d < maxD && b.h < maxH && b.h > 8; });
    const b = c.length ? pick(c) : buildings[0]; return new THREE.Vector3(b.cx, b.h, b.cz);
  }
  function setNight(f, wet) {
    for (const k of ['terrace', 'tower', 'office', 'glass']) M[k].emissiveIntensity = f * (k === 'glass' ? .9 : 1.1);
    lampMat.emissiveIntensity = f * 6;
    M.asphalt.roughness = .9 - wet * .62; M.pavement.roughness = .85 - wet * .5; M.asphalt.envMapIntensity = .4 + wet * 1.4;
  }
  return { buildings, near, groundAt, rooftop, landmarks, stallSpots, updateTraffic, updatePeds, setNight, materials: M,
    panic(p) { panicAt = p.clone(); panicT = 12; } };
}
