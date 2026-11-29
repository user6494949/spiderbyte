// Procedural character animation for MakeHuman game_engine rigs (Spiderbyte).
// Poses are described as limb DIRECTIONS in character space (x = character's left, y = up, z = forward);
// the rig aims each bone at its direction, keeping the rest twist. Poses blend smoothly; faces blink and lip-sync.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rotX = (v, a) => V(v.x, v.y * Math.cos(a) - v.z * Math.sin(a), v.y * Math.sin(a) + v.z * Math.cos(a));   // pitch: + swings forward/up
const dirFromAngles = (side, pitch, out = 0) => { // limb pointing down, swung forward by pitch, out to the side by out
  const d = rotX(V(0, -1, 0), pitch); d.x += side * Math.sin(out); return d.normalize(); };

export class HumanRig {
  constructor(root) {
    this.root = root; this.b = {}; root.traverse(o => { if (o.isBone) this.b[o.name] = o; });
    this.rest = {}; for (const [n, bn] of Object.entries(this.b)) this.rest[n] = bn.quaternion.clone();
    this.childOf = { upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r',
      hand_l: 'middle_01_l', hand_r: 'middle_01_r', foot_l: 'ball_l', foot_r: 'ball_r' };
    this.restDir = {};
    for (const [p, c] of Object.entries(this.childOf)) if (this.b[p] && this.b[c]) this.restDir[p] = this.b[c].position.clone().normalize();
    this.fingers = Object.keys(this.b).filter(n => /^(index|middle|ring|pinky)_0[123]_[lr]$/.test(n));
    this.thumbs = Object.keys(this.b).filter(n => /^thumb_0[23]_[lr]$/.test(n));
    this.meshes = []; root.traverse(o => { if (o.isMesh && o.morphTargetDictionary) this.meshes.push(o); });
    this.blinkT = 2 + Math.random() * 3; this.blinkV = 0; this.vis = {}; this.mouth = 0; this.smile = 0;
    this.pose = Poses.idle(0);
  }
  aim(name, dirChar) {
    const bn = this.b[name]; if (!bn || !this.restDir[name]) return;
    bn.quaternion.copy(this.rest[name]); bn.updateMatrixWorld(true);
    const target = tmpV.copy(dirChar).normalize().transformDirection(this.root.matrixWorld);
    const cur = tmpV2.copy(this.restDir[name]).applyQuaternion(bn.getWorldQuaternion(tmpQ)).normalize();
    const align = tmpQ2.setFromUnitVectors(cur, target);
    const parentQ = bn.parent.getWorldQuaternion(new THREE.Quaternion());
    const worldQ = bn.getWorldQuaternion(new THREE.Quaternion()).premultiply(align);
    bn.quaternion.copy(parentQ.invert().multiply(worldQ)); bn.updateMatrixWorld(true);
  }
  rotChar(name, euler, amt = 1) { // rotate a bone by an euler expressed in character space
    const bn = this.b[name]; if (!bn) return;
    const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(euler.x * amt, euler.y * amt, euler.z * amt, 'YXZ'));
    const charQ = this.root.getWorldQuaternion(new THREE.Quaternion());
    const worldRot = charQ.clone().multiply(rq).multiply(charQ.clone().invert());
    const parentQ = bn.parent.getWorldQuaternion(new THREE.Quaternion());
    const worldQ = parentQ.clone().multiply(this.rest[name]).premultiply(worldRot);
    bn.quaternion.copy(parentQ.invert().multiply(worldQ)); bn.updateMatrixWorld(true);
  }
  curl(side, amt) { // fist / relaxed hand
    for (const n of this.fingers.concat(this.thumbs)) if (n.endsWith('_' + side)) {
      const bn = this.b[n]; const ax = n.startsWith('thumb') ? V(0, 0, 1) : V(1, 0, 0);
      bn.quaternion.copy(this.rest[n]).multiply(new THREE.Quaternion().setFromAxisAngle(ax, amt * (n.startsWith('thumb') ? .6 : 1.25) * (side === 'l' ? 1 : 1)));
    }
  }
  apply(p) {
    const B = this.b; this.root.updateMatrixWorld(true);
    if (B.pelvis) { B.pelvis.quaternion.copy(this.rest.pelvis); B.pelvis.position.y = this._pelvisY ??= B.pelvis.position.y; }
    if (B.pelvis) B.pelvis.position.y = this._pelvisY + (p.drop || 0) / (this.root.scale.y || 1);
    this.rotChar('pelvis', V(p.hipPitch || 0, p.hipYaw || 0, p.hipRoll || 0));
    const sp = V(p.lean || 0, p.twist || 0, p.roll || 0);
    for (const n of ['spine_01', 'spine_02', 'spine_03']) this.rotChar(n, sp, 1 / 3);
    this.rotChar('neck_01', V((p.headPitch || 0) * .4, (p.headYaw || 0) * .4, 0));
    this.rotChar('head', V((p.headPitch || 0) * .6, (p.headYaw || 0) * .6, (p.headRoll || 0)));
    for (const s of ['l', 'r']) {
      const a = p['arm' + s.toUpperCase()], l = p['leg' + s.toUpperCase()];
      if (a) { this.aim('upperarm_' + s, a[0]); this.aim('lowerarm_' + s, a[1]); }
      if (l) { this.aim('thigh_' + s, l[0]); this.aim('calf_' + s, l[1]); this.aim('foot_' + s, l[2] || V(0, -.25, 1)); }
      this.curl(s, p['fist' + s.toUpperCase()] ?? .25);
    }
  }
  update(dt, target, blend = 10) {
    this.pose = blendPose(this.pose, target, Math.min(1, dt * blend));
    this.apply(this.pose);
    // face: blinks, lip sync visemes, smile
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkV = 1; this.blinkT = 2 + Math.random() * 4; if (Math.random() < .15) this.blinkT = .25; }
    this.blinkV = Math.max(0, this.blinkV - dt * 9);
    const blink = this.blinkV > 0 ? Math.sin(this.blinkV * Math.PI) : 0;
    for (const m of this.meshes) {
      const d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      const set = (k, v) => { if (d[k] !== undefined) inf[d[k]] += (v - inf[d[k]]) * Math.min(1, dt * 18); };
      const hard = (k, v) => { if (d[k] !== undefined) inf[d[k]] = v; };
      hard('eyeBlinkLeft', blink); hard('eyeBlinkRight', blink);
      for (const v of VISEMES) set(v, this.vis[v] || 0);
      set('jawOpen', this.mouth * .35); set('mouthSmileLeft', this.smile); set('mouthSmileRight', this.smile);
      set('browInnerUp', this.brow || 0); set('mouthFrownLeft', this.frown || 0); set('mouthFrownRight', this.frown || 0);
    }
  }
  // drive visemes from the text currently being spoken (letter -> mouth shape at ~13 letters / second)
  speak(text, t) {
    this.vis = {}; this.mouth = 0; if (!text) return;
    const i = Math.floor(t * 13) % Math.max(1, text.length), ch = text[i].toLowerCase();
    const v = LETTER[ch]; if (v) { this.vis[v] = .85; this.mouth = v === 'p_b_m_21' ? 0 : .6 + .4 * Math.sin(t * 23); }
  }
  silence() { this.vis = {}; this.mouth = 0; }
}
export const VISEMES = ['aa_ah_ax_01', 'ey_eh_uh_04', 'y_iy_ih_ix_06', 'ow_08', 'w_uw_07', 'f_v_18', 'p_b_m_21', 's_z_15', 'l_14', 'th_dh_17'];
const LETTER = { a: 'aa_ah_ax_01', e: 'ey_eh_uh_04', i: 'y_iy_ih_ix_06', y: 'y_iy_ih_ix_06', o: 'ow_08', u: 'w_uw_07', w: 'w_uw_07', f: 'f_v_18', v: 'f_v_18',
  p: 'p_b_m_21', b: 'p_b_m_21', m: 'p_b_m_21', s: 's_z_15', z: 's_z_15', c: 's_z_15', l: 'l_14', t: 'th_dh_17', d: 'th_dh_17', n: 'l_14', r: 'ow_08', k: 'aa_ah_ax_01', g: 'aa_ah_ax_01', h: 'aa_ah_ax_01', j: 's_z_15' };

function lerpV(a, b, t) { return a.clone().lerp(b, t).normalize(); }
export function blendPose(a, b, t) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (Array.isArray(y) && Array.isArray(x)) out[k] = y.map((v, i) => lerpV(x[i] || v, v, t));
    else if (Array.isArray(y)) out[k] = y; else if (Array.isArray(x)) out[k] = x;
    else out[k] = (x ?? 0) + ((y ?? 0) - (x ?? 0)) * t;
  }
  return out;
}

// ---------------- pose library ----------------
const L = 1, R = -1;   // character's left is +x
const armDown = (s, fwd = .05, out = .18, bend = .25) => [dirFromAngles(s, fwd, out), dirFromAngles(s, fwd + bend, out * .6)];
const legStraight = (s, fwd = 0, out = .04, knee = 0) => [dirFromAngles(s, fwd, out), dirFromAngles(s, fwd - knee, out)];
export const Poses = {
  idle(t) { const br = Math.sin(t * 1.7) * .02;
    return { lean: .03 + br, headPitch: -.03 + br, armL: armDown(L), armR: armDown(R), legL: legStraight(L), legR: legStraight(R), fistL: .3, fistR: .3, drop: 0 }; },
  // speed: m/s, phase: radians of the gait cycle
  locomotion(phase, speed) {
    const run = clamp((speed - 2.5) / 6, 0, 1), sprint = clamp((speed - 9) / 6, 0, 1);
    const amp = .35 + run * .55 + sprint * .2, s = Math.sin(phase), c = Math.cos(phase);
    const thighL = amp * s, thighR = -amp * s;
    const kneeL = (.15 + run * .9) * Math.max(0, -c) + .1 + run * .25, kneeR = (.15 + run * .9) * Math.max(0, c) + .1 + run * .25;
    const arm = (.3 + run * .6) * s, elbow = .2 + run * 1.1;
    return { lean: .06 + run * .22 + sprint * .12, headPitch: -.06 - run * .15, twist: -s * (.08 + run * .1), hipYaw: s * .08, drop: -run * .04 - Math.abs(c) * .03 * (1 + run),
      legL: [dirFromAngles(L, thighL, .03), dirFromAngles(L, thighL - kneeL, .03), V(0, -.2 - run * .4 * Math.max(0, -c), 1)],
      legR: [dirFromAngles(R, thighR, .03), dirFromAngles(R, thighR - kneeR, .03), V(0, -.2 - run * .4 * Math.max(0, c), 1)],
      armL: [dirFromAngles(L, -arm, .14), dirFromAngles(L, -arm + elbow, .1)], armR: [dirFromAngles(R, arm, .14), dirFromAngles(R, arm + elbow, .1)],
      fistL: .3 + run * .6, fistR: .3 + run * .6 }; },
  jump(vy) { const up = vy > 0;
    return { lean: up ? .15 : -.05, headPitch: up ? -.1 : .1, legL: [dirFromAngles(L, up ? 1.1 : .5, .08), dirFromAngles(L, up ? -.3 : -.4, .08)], legR: [dirFromAngles(R, up ? .1 : .2, .08), dirFromAngles(R, up ? -.9 : -.5, .08)],
      armL: [dirFromAngles(L, up ? 1.8 : .4, .7), dirFromAngles(L, up ? 2.2 : .9, .5)], armR: [dirFromAngles(R, up ? .8 : .4, .7), dirFromAngles(R, up ? 1.4 : .9, .5)], fistL: .5, fistR: .5 }; },
  flip(p) { // tuck somersault, p 0..1
    return { lean: Math.sin(p * Math.PI) * 1.1, headPitch: .3, legL: [dirFromAngles(L, 1.9, .1), dirFromAngles(L, .1, .1)], legR: [dirFromAngles(R, 1.9, .1), dirFromAngles(R, .1, .1)],
      armL: [dirFromAngles(L, 1.2, .3), dirFromAngles(L, 2.4, .2)], armR: [dirFromAngles(R, 1.2, .3), dirFromAngles(R, 2.4, .2)], fistL: .9, fistR: .9, drop: -.25 }; },
  // anchor: direction from shoulder to the byte-line anchor, in character space
  swing(t, anchor, lean = 0) {
    const a = anchor ? anchor.clone().normalize() : V(.15, 1, .35).normalize();
    const kick = Math.sin(t * 2.2) * .25;
    const left = a.x > .08;   // character left is +X: shoot with the hand on the anchor's side
    const up = [a, a.clone().add(V(0, .05, .02)).normalize()];
    return { lean: -.1 + lean * .2, roll: left ? .15 : -.15, headPitch: -.25, twist: left ? -.1 : .1,
      armR: left ? [dirFromAngles(R, .5 + kick, .5), dirFromAngles(R, 1.6, .3)] : up, armL: left ? up : [dirFromAngles(L, .5 + kick, .5), dirFromAngles(L, 1.6, .3)],
      fistL: left ? 1 : .6, fistR: left ? .6 : 1,
      legL: [dirFromAngles(L, .9 + kick, .12), dirFromAngles(L, -.2 + kick, .12)], legR: [dirFromAngles(R, .25 - kick, .1), dirFromAngles(R, -.6 - kick, .1)] }; },
  wallrun(t) { const s = Math.sin(t * 12);
    return { lean: -.25, headPitch: -.5, legL: [dirFromAngles(L, 1.2 + s * .6, .2), dirFromAngles(L, .2 + s * .3, .2)], legR: [dirFromAngles(R, 1.2 - s * .6, .2), dirFromAngles(R, .2 - s * .3, .2)],
      armL: [dirFromAngles(L, 2.6 + s * .4, .4), dirFromAngles(L, 2.9 + s * .3, .3)], armR: [dirFromAngles(R, 2.6 - s * .4, .4), dirFromAngles(R, 2.9 - s * .3, .3)], fistL: .9, fistR: .9 }; },
  zip() { return { lean: .45, headPitch: -.3, armL: [V(.05, .35, 1).normalize(), V(0, .4, 1).normalize()], armR: [V(-.05, .35, 1).normalize(), V(0, .4, 1).normalize()],
    legL: [dirFromAngles(L, -.4, .05), dirFromAngles(L, -1.0, .05)], legR: [dirFromAngles(R, -.2, .05), dirFromAngles(R, -.8, .05)], fistL: 1, fistR: 1 }; },
  // combat: step 0 jab L, 1 cross R, 2 hook L, 3 roundhouse kick R. a = 0..1 strike progress
  strike(step, a) { const e = Math.sin(clamp(a, 0, 1) * Math.PI);
    const guard = { lean: .12, twist: 0, headPitch: .05, armL: [dirFromAngles(L, 1.0, .35), dirFromAngles(L, 2.5, .1)], armR: [dirFromAngles(R, .9, .35), dirFromAngles(R, 2.6, .1)],
      legL: [dirFromAngles(L, .35, .15), dirFromAngles(L, .05, .15)], legR: [dirFromAngles(R, -.35, .15), dirFromAngles(R, -.6, .15)], fistL: 1, fistR: 1, drop: -.06 };
    const hit = { ...guard };
    if (step === 0) { hit.armL = [V(.12, .1, 1).normalize(), V(.05, .05, 1).normalize()]; hit.twist = -.45; }
    if (step === 1) { hit.armR = [V(-.1, .12, 1).normalize(), V(-.05, .05, 1).normalize()]; hit.twist = .55; hit.lean = .3; }
    if (step === 2) { hit.armL = [V(.9, .3, .4).normalize(), V(-.6, .15, .8).normalize()]; hit.twist = -.8; }
    if (step === 3) { hit.legR = [V(-.25, .15, 1).normalize(), V(-.2, .25, 1).normalize(), V(0, .3, 1)]; hit.lean = -.45; hit.twist = .9; hit.armL = [dirFromAngles(L, .3, 1.2), dirFromAngles(L, .5, 1.0)]; }
    return blendPose(guard, hit, e); },
  dodge(p) { return Poses.flip(p); },
  perch(t) { const br = Math.sin(t * 1.5) * .02;
    return { lean: .75 + br, headPitch: -.55, drop: -.55, legL: [dirFromAngles(L, 1.6, .35), dirFromAngles(L, -.2, .3)], legR: [dirFromAngles(R, 1.6, .35), dirFromAngles(R, -.2, .3)],
      armL: [dirFromAngles(L, .9, .25), dirFromAngles(L, .4, .15)], armR: [dirFromAngles(R, .95, .25), dirFromAngles(R, .4, .15)], fistL: .6, fistR: .4 }; },
  sitLedge(t) { const sw = Math.sin(t * 1.3) * .15;
    return { lean: -.05, headPitch: .12 + Math.sin(t * .4) * .05, drop: -.5, legL: [dirFromAngles(L, 1.45, .12), dirFromAngles(L, .2 + sw, .12)], legR: [dirFromAngles(R, 1.45, .12), dirFromAngles(R, .2 - sw, .12)],
      armL: [dirFromAngles(L, .1, .45), dirFromAngles(L, .5, .4)], armR: [dirFromAngles(R, .1, .45), dirFromAngles(R, .5, .4)], fistL: .2, fistR: .2 }; },
  sitChair(t) { return { ...Poses.sitLedge(t), lean: .05, legL: [dirFromAngles(L, 1.5, .1), dirFromAngles(L, 0, .1)], legR: [dirFromAngles(R, 1.5, .1), dirFromAngles(R, 0, .1)],
    armL: [dirFromAngles(L, .5, .15), dirFromAngles(L, 1.4, .1)], armR: [dirFromAngles(R, .5, .15), dirFromAngles(R, 1.4, .1)] }; },
  talk(t, energy = 1) { const g = Math.sin(t * 2.1) * .5 + .5, h = Math.sin(t * 1.3 + 1) * .5 + .5;
    const base = Poses.idle(t);
    return { ...base, headYaw: Math.sin(t * .9) * .12 * energy, headPitch: -.03 + Math.sin(t * 1.7) * .04 * energy,
      armR: [dirFromAngles(R, .35 + g * .45 * energy, .2), dirFromAngles(R, 1.3 + g * .4 * energy, .05)], armL: [dirFromAngles(L, .15 + h * .3 * energy, .18), dirFromAngles(L, .8 + h * .5 * energy, .1)], fistR: .15, fistL: .2 }; },
  armsCrossed(t) { return { ...Poses.idle(t), armL: [dirFromAngles(L, .5, -.1), V(-.95, .05, .3).normalize()], armR: [dirFromAngles(R, .55, -.1), V(.95, .1, .3).normalize()], fistL: .5, fistR: .5 }; },
  phone(t, talking = true) { const p = talking ? Poses.talk(t, .5) : Poses.idle(t);
    return { ...p, armR: [V(-.25, -.35, .25).normalize(), V(.35, .9, .2).normalize()], headRoll: .12, fistR: .7 }; },
  holdItem(t) { return { ...Poses.idle(t), headPitch: .35, armL: [dirFromAngles(L, .55, .05), V(-.3, .25, 1).normalize()], armR: [dirFromAngles(R, .55, .05), V(.3, .25, 1).normalize()], fistL: .5, fistR: .5 }; },
  wheelchair(t) { return { ...Poses.sitChair(t), lean: .08, armL: [dirFromAngles(L, .25, .3), dirFromAngles(L, 1.2, .25)], armR: [dirFromAngles(R, .25, .3), dirFromAngles(R, 1.2, .25)] }; },
  wave(t) { return { ...Poses.idle(t), armR: [V(-.7, .55, .2).normalize(), V(-.15 + Math.sin(t * 8) * .35, 1, 0).normalize()], fistR: 0 }; },
  hurt(t) { return { ...Poses.idle(t), lean: -.35, headPitch: .25, armL: [dirFromAngles(L, .6, .6), dirFromAngles(L, 1.8, .4)], armR: [dirFromAngles(R, .6, .6), dirFromAngles(R, 1.8, .4)] }; },
};
