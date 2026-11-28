// Don: 15, slim, curly dark-brown hair, homemade mask (Chapter 1 look). Original design.
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a);

function maskTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#2b2e34'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .05})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1, 1); } // fabric weave
  // Don's hand-drawn "broken byte" circuit pattern in silver marker
  g.strokeStyle = 'rgba(205,212,220,.85)'; g.lineWidth = 3.2; g.lineCap = 'round';
  const trace = (pts) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); const e = pts[pts.length - 1]; g.beginPath(); g.arc(e[0], e[1], 5, 0, 7); g.stroke(); };
  for (let i = 0; i < 14; i++) {
    let x = 40 + Math.random() * 432, y = 40 + Math.random() * 432; const pts = [[x, y]];
    for (let k = 0; k < 4; k++) { if (k % 2) x += R(-70, 70); else y += R(-70, 70); pts.push([x, y]); }
    trace(pts);
  }
  // the broken line logo on the forehead
  g.lineWidth = 7; g.beginPath(); g.moveTo(190, 120); g.lineTo(245, 120); g.moveTo(268, 120); g.lineTo(322, 120); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildDon() {
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf0c6a6, roughness: .52, sheen: .4, sheenColor: new THREE.Color(0xffd9c4), sheenRoughness: .6, clearcoat: .05 });
  const flush = new THREE.MeshPhysicalMaterial({ color: 0xec9f93, roughness: .55, transparent: true, opacity: .35 });
  const hoodie = new THREE.MeshStandardMaterial({ color: 0x5d636c, roughness: .95 });
  const hoodieDark = new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: .95 });
  const jogger = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: .9 });
  const shoe = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: .55 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: .8 });
  const tech = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: .3, metalness: .8 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x0b2a2a, emissive: 0x2ee6d6, emissiveIntensity: 2.2 });
  const hairA = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: .62 });
  const eyeW = new THREE.MeshPhysicalMaterial({ color: 0xf6f3ee, roughness: .12, clearcoat: 1 });
  const iris = new THREE.MeshPhysicalMaterial({ color: 0x3d2414, roughness: .15, clearcoat: 1 });
  const pupil = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const lipM = new THREE.MeshPhysicalMaterial({ color: 0xcf8a82, roughness: .4 });
  const mouthM = new THREE.MeshStandardMaterial({ color: 0x4a1c22, roughness: .8 });
  const teethM = new THREE.MeshPhysicalMaterial({ color: 0xf7f4ec, roughness: .2, clearcoat: .6 });
  const browM = new THREE.MeshStandardMaterial({ color: 0x2b1b12, roughness: .9 });
  const maskM = new THREE.MeshStandardMaterial({ map: maskTexture(), roughness: .9 });
  const tape = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: .5, metalness: .2 });

  const P = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pivot = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

  // legs: hip -> knee joints
  const legs = [-1, 1].map(s => {
    const hip = pivot(body, s * .1, .92, 0);
    P(new THREE.CapsuleGeometry(.075, .34, 4, 10), jogger, 0, -.22, 0, hip);
    const knee = pivot(hip, 0, -.45, 0);
    P(new THREE.CapsuleGeometry(.062, .34, 4, 10), jogger, 0, -.21, 0, knee);
    const foot = P(new THREE.BoxGeometry(.11, .085, .27), shoe, 0, -.43, .045, knee);
    P(new THREE.BoxGeometry(.115, .03, .28), sole, 0, -.47, .045, knee);
    return { hip, knee, foot };
  });
  // torso: slim teen in a hoodie
  const torso = pivot(body, 0, .92, 0);
  const chest = new THREE.Mesh(new THREE.LatheGeometry([[.0, 0], [.15, .02], [.17, .12], [.18, .3], [.2, .44], [.17, .52], [.06, .58], [0, .58]].map(p => new THREE.Vector2(p[0], p[1])), 18), hoodie);
  chest.scale.set(1, 1, .72); chest.castShadow = true; torso.add(chest);
  const pocket = P(new THREE.BoxGeometry(.24, .1, .03), hoodieDark, 0, .17, .13, torso);
  const hood = P(new THREE.TorusGeometry(.12, .045, 8, 16), hoodieDark, 0, .55, -.05, torso); hood.rotation.x = Math.PI / 2.4;
  for (const s of [-1, 1]) { const st = P(new THREE.CylinderGeometry(.006, .006, .14), shoe, s * .04, .42, .13, torso); st.rotation.x = .2; }
  // arms + wrist launchers
  const arms = [-1, 1].map(s => {
    const sh = pivot(torso, s * .21, .5, 0);
    P(new THREE.SphereGeometry(.075, 10, 8), hoodie, 0, 0, 0, sh);
    P(new THREE.CapsuleGeometry(.058, .24, 4, 10), hoodie, 0, -.16, 0, sh);
    const el = pivot(sh, 0, -.31, 0);
    P(new THREE.CapsuleGeometry(.05, .2, 4, 10), hoodie, 0, -.13, 0, el);
    P(new THREE.CylinderGeometry(.058, .058, .09, 12), tech, 0, -.2, 0, el);
    P(new THREE.BoxGeometry(.035, .06, .02), glow, 0, -.2, .056, el);
    P(new THREE.SphereGeometry(.05, 10, 8), skin, 0, -.29, 0, el).scale.set(.9, 1.2, .7);
    return { sh, el };
  });
  // neck + head
  const neck = P(new THREE.CylinderGeometry(.045, .052, .1, 10), skin, 0, .62, 0, torso);
  const head = pivot(torso, 0, .79, .01);
  const face = new THREE.Group(); head.add(face);
  const skull = P(new THREE.SphereGeometry(.112, 32, 24), skin, 0, 0, 0, face); skull.scale.set(.92, 1.06, 1);
  P(new THREE.SphereGeometry(.088, 24, 16), skin, 0, -.05, .025, face).scale.set(1, .78, .95);          // soft round jaw
  for (const s of [-1, 1]) {
    P(new THREE.SphereGeometry(.036, 16, 12), skin, s * .052, -.028, .072, face);                        // full cheeks
    P(new THREE.SphereGeometry(.024, 12, 8), flush, s * .058, -.024, .088, face).scale.set(1, .6, .3);
    const ew = P(new THREE.SphereGeometry(.0165, 16, 12), eyeW, s * .039, .018, .094, face); ew.scale.set(1.4, .72, .55); // almond, slightly wide-set
    P(new THREE.CircleGeometry(.0105, 18), iris, s * .039, .0175, .1035, face);
    P(new THREE.CircleGeometry(.0048, 12), pupil, s * .039, .0175, .1037, face);
    const lid = P(new THREE.TorusGeometry(.019, .0028, 4, 12, Math.PI), skin, s * .039, .019, .099, face); lid.scale.set(1.15, .75, 1);
    const brow = P(new THREE.CapsuleGeometry(.0045, .034, 3, 6), browM, s * .041, .049, .101, face); brow.rotation.z = Math.PI / 2 + s * .2;
    P(new THREE.SphereGeometry(.024, 12, 10), skin, s * .105, .002, -.008, face).scale.set(.32, 1, .72);   // ears, close to the head
    // smile crinkles
    const cr = P(new THREE.TorusGeometry(.008, .0012, 3, 8, Math.PI / 2), flush, s * .063, .008, .093, face); cr.rotation.z = s > 0 ? -.4 : Math.PI - .2;
  }
  const bridge = P(new THREE.CylinderGeometry(.009, .015, .045, 10), skin, 0, -.002, .108, face); bridge.rotation.x = .3;  // straight bridge
  P(new THREE.SphereGeometry(.0165, 12, 10), skin, 0, -.026, .114, face);                                                 // rounded tip
  P(new THREE.SphereGeometry(.0035, 6, 4), new THREE.MeshStandardMaterial({ color: 0xe0908a }), .003, .004, .115, face); // tiny blemish
  const mouth = P(new THREE.SphereGeometry(.025, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mouthM, 0, -.058, .095, face); mouth.scale.set(1.15, .5, .4);
  P(new THREE.BoxGeometry(.034, .008, .006), teethM, 0, -.0605, .104, face);
  const upper = P(new THREE.TorusGeometry(.024, .0045, 6, 18, Math.PI), lipM, 0, -.057, .099, face); upper.rotation.z = Math.PI; upper.scale.y = .45;
  const lower = P(new THREE.TorusGeometry(.022, .0062, 6, 18, Math.PI), lipM, 0, -.066, .097, face); lower.rotation.z = Math.PI; lower.scale.y = .5;

  // thick, wavy-curly, voluminous hair falling over the forehead (instanced curls)
  const curlGeo = new THREE.TorusKnotGeometry(.012, .0065, 22, 5, 2, 3);
  const curls = new THREE.InstancedMesh(curlGeo, hairA, 520); curls.castShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
  const caramel = new THREE.Color(0x7a5232), base = new THREE.Color(0x2a1a10), dark = new THREE.Color(0x1a100a);
  let n = 0;
  while (n < 520) {
    const th = Math.random() * Math.PI * 2, ph = Math.acos(1 - Math.random() * 1.25);
    let x = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(th);
    if (z > .5 && y < .45) continue;                       // keep the face clear
    const fringe = z > .35 && y < .75;
    const r = .118 + R(0, .03) + (y > .6 ? .012 : 0);
    pos.set(x * r * 1.02, y * r + .02 - (fringe ? .012 : 0), z * r - .004);
    e.set(R(0, 6), R(0, 6), R(0, 6)); q.setFromEuler(e); const s = R(.8, 1.35); sc.set(s, s, s);
    m.compose(pos, q, sc); curls.setMatrixAt(n, m);
    curls.setColorAt(n, Math.random() < .13 ? caramel : Math.random() < .5 ? base : dark); n++;
  }
  face.add(curls);
  P(new THREE.SphereGeometry(.117, 20, 14), hairA, 0, .03, -.012, face).scale.set(.96, .92, .98); // scalp under the curls

  // homemade mask: fabric hood + angular cyan lenses + tape at the back
  const mask = new THREE.Group(); head.add(mask);
  const mm = P(new THREE.SphereGeometry(.128, 32, 24), maskM, 0, .005, 0, mask); mm.scale.set(.95, 1.1, 1.02);
  for (const s of [-1, 1]) {
    const lens = P(new THREE.CylinderGeometry(.028, .022, .012, 5), glow, s * .042, .018, .118, mask);
    lens.rotation.x = Math.PI / 2; lens.rotation.y = s * .4; lens.rotation.z = s * .35; lens.scale.set(1.25, 1, .8);
    P(new THREE.TorusGeometry(.03, .004, 4, 5), tech, s * .042, .018, .114, mask).rotation.z = s * .35;
  }
  const band = P(new THREE.TorusGeometry(.126, .012, 6, 24, Math.PI * .9), tape, 0, .02, -.01, mask); band.rotation.set(0, Math.PI * 1.05, 0);
  mask.visible = false;

  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const rig = { root, body, torso, head, face, mask, legs, arms, masked: false,
    setMask(on) { rig.masked = on; mask.visible = on; curls.visible = !on; face.visible = !on; } };
  return rig;
}

// Procedural animation: blends between poses by state.
export function animateDon(rig, st, dt, t) {
  const k = Math.min(1, dt * 14), L = rig.legs, A = rig.arms;
  const target = { hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, shLz: .08, shRz: -.08, elL: 0, elR: 0, lean: 0, twist: 0, crouch: 0 };
  const sp = st.speed;
  if (st.mode === 'ground') {
    const amp = Math.min(1, sp / 10), ph = t * (6 + sp * .55);
    target.hipL = Math.sin(ph) * .9 * amp; target.hipR = -target.hipL;
    target.kneeL = Math.max(0, -Math.sin(ph - .6)) * 1.3 * amp; target.kneeR = Math.max(0, Math.sin(ph - .6)) * 1.3 * amp;
    target.shL = -target.hipL * .8; target.shR = -target.hipR * .8; target.elL = target.elR = -.5 * amp - .1;
    target.lean = Math.min(.45, sp * .025);
    if (sp < .5) { target.shLz = .12; target.shRz = -.12; target.elL = target.elR = -.12; target.lean = Math.sin(t * 1.6) * .015; }
    if (st.perched) { target.crouch = .32; target.hipL = target.hipR = -1.2; target.kneeL = target.kneeR = 2.1; target.lean = .55; target.shL = target.shR = -.5; }
  } else if (st.mode === 'swing') {
    target.shR = -2.95; target.shRz = -.25; target.elR = -.1; target.shL = -.4 + Math.sin(t * 3) * .2; target.elL = -.9;
    target.hipL = -.6; target.hipR = .2; target.kneeL = .9; target.kneeR = .4; target.lean = .1 + st.swingLean * .3;
  } else if (st.mode === 'wall') {
    const ph = t * 14; target.hipL = Math.sin(ph) * .9 - .6; target.hipR = -Math.sin(ph) * .9 - .6; target.kneeL = target.kneeR = 1.1;
    target.shL = -2.2 + Math.sin(ph) * .4; target.shR = -2.2 - Math.sin(ph) * .4; target.lean = -.25;
  } else if (st.mode === 'zip' || st.mode === 'lunge') {
    target.shR = target.shL = -2.8; target.hipL = target.hipR = -.3; target.kneeL = target.kneeR = .5; target.lean = .7;
  } else { // air
    const up = st.vy > 0;
    target.hipL = up ? -.9 : -.3; target.hipR = up ? .3 : .2; target.kneeL = up ? 1.4 : .6; target.kneeR = .3;
    target.shL = -1.4; target.shR = -1.1; target.shLz = .6; target.shRz = -.6; target.lean = .2 + Math.sin(t * 2.5) * .06;
    if (st.flip > 0) { target.hipL = target.hipR = -1.8; target.kneeL = target.kneeR = 2.2; }
  }
  if (st.attack > 0) { // strikes: alternate arms, a kick on the finisher
    const a = st.attack, s = st.comboStep % 4;
    if (s === 3) { target.hipR = -1.9 * a; target.kneeR = .1; target.lean = -.3; }
    else if (s % 2) { target.shL = -1.6 * a - .2; target.elL = -.1; target.twist = -.5 * a; }
    else { target.shR = -1.6 * a - .2; target.elR = -.1; target.twist = .5 * a; }
  }
  const lerp = (o, key, v) => { o.rotation[key] += (v - o.rotation[key]) * k; };
  lerp(L[0].hip, 'x', target.hipL); lerp(L[1].hip, 'x', target.hipR);
  lerp(L[0].knee, 'x', target.kneeL); lerp(L[1].knee, 'x', target.kneeR);
  lerp(A[0].sh, 'x', target.shL); lerp(A[1].sh, 'x', target.shR);
  lerp(A[0].sh, 'z', target.shLz); lerp(A[1].sh, 'z', target.shRz);
  lerp(A[0].el, 'x', target.elL); lerp(A[1].el, 'x', target.elR);
  lerp(rig.body, 'x', target.lean); lerp(rig.torso, 'y', target.twist);
  rig.body.position.y += ((-target.crouch) - rig.body.position.y) * k;
  if (st.flip > 0) rig.body.rotation.x = -(1 - st.flip) * Math.PI * 2;
  rig.head.rotation.x = -rig.body.rotation.x * .4;
}
