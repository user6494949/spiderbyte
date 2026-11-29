// Night Shift: the moped chase. A thief on a stolen moped rides a fixed route through Northside's streets;
// Don has to keep up and web him three times (Q, within 28 m) or tackle him (F, within 4 m) before he reaches
// the dual carriageway at the north edge. The thief speeds up when Don is close and eases off when he's far,
// so the chase stays tense instead of being won or lost in the first ten seconds.
import * as THREE from 'three';
import { Poses } from './anim.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function makeMoped() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xb8352c, roughness: .35, metalness: .3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: .7 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: .2, metalness: 1 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .9 });
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(.42, .34, 1.05), paint, 0, .55, -.08);                   // body / floorboard
  add(new THREE.BoxGeometry(.4, .62, .16), paint, 0, .82, .42, -.25);                 // leg shield
  add(new THREE.BoxGeometry(.34, .12, .62), dark, 0, .86, -.22);                       // seat
  add(new THREE.CylinderGeometry(.03, .03, .78, 8), chrome, 0, 1.0, .5, -.35);        // steering column
  add(new THREE.BoxGeometry(.62, .05, .05), chrome, 0, 1.36, .62);                     // handlebar
  const w1 = add(new THREE.CylinderGeometry(.24, .24, .12, 18), tyre, 0, .24, .62); w1.rotation.z = Math.PI / 2;
  const w2 = add(new THREE.CylinderGeometry(.24, .24, .12, 18), tyre, 0, .24, -.6); w2.rotation.z = Math.PI / 2;
  const head = add(new THREE.SphereGeometry(.08, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), 0, 1.18, .7);
  add(new THREE.BoxGeometry(.16, .06, .03), new THREE.MeshBasicMaterial({ color: 0xff2a2a }), 0, .78, -.62);
  const beam = new THREE.SpotLight(0xfff1d0, 30, 30, .5, .6, 1.5); beam.position.copy(head.position); beam.target.position.set(0, 0, 9); g.add(beam, beam.target);
  g.userData.wheels = [w1, w2];
  return g;
}

export function createChase({ scene, cloneChar, city, toast, audio, burst }) {
  const C = { active: false, hits: 0, slowT: 0, lostT: 0, s: 0, speed: 15, done: null, route: [], len: 0 };
  let moped = null, rider = null, net = null;
  function routeLength(r) { let L = 0; for (let i = 1; i < r.length; i++) L += r[i].distanceTo(r[i - 1]); return L; }
  function pointAt(s) {               // position + heading at distance s along the route
    let acc = 0;
    for (let i = 1; i < C.route.length; i++) {
      const a = C.route[i - 1], b = C.route[i], seg = a.distanceTo(b);
      if (acc + seg >= s) { const k = (s - acc) / seg; return { p: a.clone().lerp(b, k), dir: b.clone().sub(a).normalize(), i }; }
      acc += seg;
    }
    const n = C.route.length; return { p: C.route[n - 1].clone(), dir: C.route[n - 1].clone().sub(C.route[n - 2]).normalize(), i: n - 1 };
  }
  function start(route, onDone) {
    C.route = route; C.len = routeLength(route); C.s = 0; C.hits = 0; C.slowT = 0; C.lostT = 0; C.active = true; C.done = onDone;
    if (!moped) { moped = makeMoped(); scene.add(moped);
      rider = cloneChar('npc3') || cloneChar('npc0'); if (rider) { rider.root.position.set(0, .28, -.18); rider.root.scale.setScalar(.98); moped.add(rider.root); } }
    if (net) { moped.remove(net); net = null; }
    moped.visible = true; const p0 = pointAt(0); moped.position.copy(p0.p); moped.lookAt(p0.p.clone().add(p0.dir));
  }
  function stop() { C.active = false; if (moped) moped.visible = false; }
  function thiefPos() { return moped ? moped.position.clone().add(V(0, 1.1, 0)) : null; }
  function webHit(from) {                  // Q: a web line that tangles the back wheel
    if (!C.active || !moped) return false;
    const d = from.distanceTo(moped.position); if (d > 28) return false;
    C.hits++; C.slowT = 1.6; audio && audio.fx.thwip(); burst && burst(moped.position.clone().add(V(0, .6, 0)), 0xe9fbff, 14, .8);
    if (!net) { net = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), new THREE.MeshBasicMaterial({ color: 0xeefcff, wireframe: true, transparent: true, opacity: .8 })); net.position.set(0, .3, -.6); moped.add(net); }
    net.scale.setScalar(.6 + C.hits * .35);
    if (C.hits >= 3) { finish(true); return true; }
    toast && toast(['Back wheel webbed', 'He\'s wobbling. Once more!'][C.hits - 1] || 'Hit');
    return true;
  }
  function tackle(from) { if (!C.active || !moped) return false; if (from.distanceTo(moped.position) > 4.2) return false; finish(true); return true; }
  function finish(caught) {
    C.active = false; const cb = C.done; C.done = null;
    if (caught) { audio && audio.fx.punch(true); burst && burst(moped.position.clone().add(V(0, .8, 0)), 0xe9fbff, 30, 1.1); }
    cb && cb(caught);
  }
  const tmp = V();
  function update(dt, t, playerPos) {
    if (!moped || !moped.visible) return null;
    if (!C.active) { if (rider) rider.rig.update(dt, Poses.sitChair(t), 8); return null; }
    const dist = playerPos.distanceTo(moped.position);
    // rubber band: push on when Don is close, ease off when he falls behind
    let target = dist < 14 ? 21 : dist < 30 ? 18 : dist < 60 ? 15 : dist < 100 ? 12 : 10;
    if (C.slowT > 0) { C.slowT -= dt; target *= .45; }
    C.speed += (target - C.speed) * Math.min(1, dt * 1.6);
    C.s += C.speed * dt;
    const { p, dir } = pointAt(C.s);
    // weave a little, lean into corners
    const side = V(dir.z, 0, -dir.x), weave = Math.sin(t * 1.3) * .6 + (C.slowT > 0 ? Math.sin(t * 14) * .25 : 0);
    moped.position.copy(p).addScaledVector(side, weave).setY(.02);
    tmp.copy(moped.position).add(dir); moped.lookAt(tmp);
    const ahead = pointAt(C.s + 6).dir, turn = dir.x * ahead.z - dir.z * ahead.x;
    moped.rotation.z = THREE.MathUtils.clamp(-turn * 2.4, -.45, .45) + (C.slowT > 0 ? Math.sin(t * 16) * .08 : 0);
    for (const w of moped.userData.wheels) w.rotation.x += C.speed * dt / .24;
    if (rider) { const pose = Poses.sitChair(t); pose.armL = [V(.25, -.35, .9).normalize(), V(.05, -.05, 1).normalize()]; pose.armR = [V(-.25, -.35, .9).normalize(), V(-.05, -.05, 1).normalize()]; pose.headYaw = dist < 30 ? Math.sin(t * 2) * .6 : 0; rider.rig.update(dt, pose, 8); }
    if (dist > 150) C.lostT += dt; else C.lostT = Math.max(0, C.lostT - dt * 2);
    if (C.s >= C.len) { finish(false); return { escaped: true }; }
    if (C.lostT > 6) { finish(false); return { lost: true }; }
    return { dist, left: C.len - C.s, frac: C.s / C.len, hits: C.hits };
  }
  return { start, stop, update, webHit, tackle, thiefPos, get active() { return C.active; }, get mesh() { return moped; } };
}
