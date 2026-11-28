// Cinematic scenes: actors (rigged MakeHuman characters), automatic shot selection per dialogue line
// (establishing wide, speaker close-up, over-the-shoulder, medium two-shot, low angle), slow camera moves,
// letterbox, depth of field, lip sync on the speaker and listening/blinking on everyone else.
import * as THREE from 'three';
import { Poses } from './anim.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export function createCinema({ scene, camera, bokeh, audio }) {
  // cinematic lighting rig: soft key from camera-left, warm rim from behind the subject (only on during scenes)
  const key = new THREE.SpotLight(0xfff1e0, 0, 12, .5, .8, 1.2), rim = new THREE.PointLight(0xffc89a, 0, 6, 1.5), fill = new THREE.PointLight(0x9fb6ff, 0, 6, 1.5);
  scene.add(key, key.target, rim, fill);
  function lightRig(on, subj) {
    key.intensity = on ? 9 : 0; rim.intensity = on ? 3 : 0; fill.intensity = on ? 1.2 : 0; if (!on || !subj) return;
    const h = headPos(subj), toCam = camera.position.clone().sub(h).setY(0).normalize(), left = V(-toCam.z, 0, toCam.x);
    key.position.copy(h).addScaledVector(toCam, 1.6).addScaledVector(left, 1).add(V(0, .7, 0)); key.target.position.copy(h);
    rim.position.copy(h).addScaledVector(toCam, -1).addScaledVector(left, -.6).add(V(0, .5, 0));
    fill.position.copy(h).addScaledVector(toCam, 1.2).addScaledVector(left, -1.2);
  }
  const C = { active: false, actors: {}, shot: null, t: 0, line: null, lineT: 0 };
  function headPos(a) { const p = V(); (a.rig.b.head || a.root).getWorldPosition(p); return p.add(V(0, .1, 0)); }   // head bone sits at the skull base: aim at the eyes
  // which way the chest actually points (left shoulder minus right shoulder, crossed with up): robust to poses and parent rotations
  function facing(a) {
    const L = a.rig.b.clavicle_l || a.rig.b.upperarm_l, R = a.rig.b.clavicle_r || a.rig.b.upperarm_r;
    if (L && R) { const l = V(), r = V(); L.getWorldPosition(l); R.getWorldPosition(r); const f = l.sub(r).cross(V(0, 1, 0)).setY(0); if (f.lengthSq() > 1e-6) return f.normalize(); }
    const q = new THREE.Quaternion(); a.root.getWorldQuaternion(q); return V(0, 0, 1).applyQuaternion(q).setY(0).normalize();
  }
  // framing presets relative to a subject (and optional partner)
  function frame(kind, subj, partner) {
    const h = headPos(subj), f = facing(subj), side = V(f.z, 0, -f.x);
    const toP = partner ? headPos(partner).sub(h).setY(0).normalize() : side;
    switch (kind) {
      case 'close': return { from: h.clone().addScaledVector(f, 1.25).addScaledVector(toP, .4).add(V(0, -.02, 0)), look: h.clone().add(V(0, -.06, 0)), fov: 30, drift: V(0, .01, 0).addScaledVector(f, -.08), f: 2.2 };
      case 'xclose': return { from: h.clone().addScaledVector(f, .85).addScaledVector(toP, .18).add(V(0, -.03, 0)), look: h.clone().add(V(0, -.04, 0)), fov: 26, drift: f.clone().multiplyScalar(-.05), f: 1.8 };
      case 'medium': return { from: h.clone().addScaledVector(f, 2.1).addScaledVector(side, .7).add(V(0, -.2, 0)), look: h.clone().add(V(0, -.35, 0)), fov: 32, drift: side.clone().multiplyScalar(.25), f: 4 };
      case 'ots': { const ph = headPos(partner); const back = ph.clone().sub(h).setY(0).normalize();
        return { from: ph.clone().addScaledVector(back, .75).addScaledVector(V(back.z, 0, -back.x), .45).add(V(0, .08, 0)), look: h, fov: 30, drift: V(0, .02, 0), f: 3 }; }
      case 'two': { const ph = headPos(partner), mid = h.clone().add(ph).multiplyScalar(.5), axis = ph.clone().sub(h).setY(0); const perp = V(axis.z, 0, -axis.x).normalize();
        return { from: mid.clone().addScaledVector(perp, axis.length() * 1.3 + 2.2).add(V(0, .1, 0)), look: mid.clone().add(V(0, -.2, 0)), fov: 34, drift: axis.clone().normalize().multiplyScalar(.4), f: 5 }; }
      case 'low': return { from: h.clone().addScaledVector(f, 2.4).addScaledVector(side, -.6).add(V(0, -1.3, 0)), look: h.clone().add(V(0, .4, 0)), fov: 38, drift: V(0, .15, 0), f: 4 };
      case 'wide': return { from: h.clone().addScaledVector(f, 9).addScaledVector(side, 5).add(V(0, 2.5, 0)), look: h.clone().add(V(0, -.6, 0)), fov: 40, drift: side.clone().multiplyScalar(1.6), f: 10 };
    }
  }
  function cut(shot) { C.shot = { ...shot, t: 0 }; }
  function setCam(dt) {
    const s = C.shot; if (!s) return; s.t += dt;
    const k = ease(Math.min(1, s.t / (s.dur || 6)));
    if (s.path) { camera.position.lerpVectors(s.path[0], s.path[1], k); camera.lookAt(new THREE.Vector3().lerpVectors(s.look[0], s.look[1], k)); }
    else { camera.position.copy(s.from).addScaledVector(s.drift || V(), k); camera.lookAt(s.look); }
    camera.fov += ((s.fov || 35) - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix();
    if (bokeh) { bokeh.enabled = true; bokeh.uniforms.focus.value = camera.position.distanceTo(s.look instanceof Array ? s.look[1] : s.look); bokeh.uniforms.aperture.value = .0009 * (s.ap || 1); }
  }
  // scene definition: { actors: {Name: actorObj}, establish: {path:[from,to], look:[a,b], dur}, shots?: {lineIndex: {kind, who, partner}} }
  async function play(def, lines, say) {
    C.active = true; C.actors = def.actors; document.body.classList.add('cine', 'letterbox');
    if (def.establish) { cut({ ...def.establish }); await waitSkippable(def.establish.dur * 1000 * .8); }
    const names = Object.keys(def.actors); let prevSpeaker = null, n = 0;
    C.skipping = performance.now() - (C.skipAt || 0) < 1500;   // a skip pressed just before the scene began still counts
    for (const [who, text] of lines) {
      if (C.skipping) break;
      const a = def.actors[who], other = def.actors[names.find(x => x !== who && def.actors[x])] ;
      const forced = def.shots && def.shots[n];
      let kind = forced ? forced.kind : !a ? (def.voiceShot || 'medium') : n === 0 ? 'medium' : who === prevSpeaker ? (n % 2 ? 'xclose' : 'medium') : other && n % 3 === 1 ? 'ots' : 'close';
      if ((kind === 'ots' || kind === 'two') && !other) kind = 'close';
      const subj = forced && forced.who ? def.actors[forced.who] : a || def.actors[def.focus || names[0]];
      if (subj) cut({ ...frame(kind, subj, kind === 'ots' || kind === 'two' ? (subj === a ? other : a) : other), dur: Math.max(3, text.length * .07) });
      C.line = { who, text }; C.lineT = 0; prevSpeaker = who; n++;
      await say([[who, text]]);
    }
    C.line = null; for (const a of Object.values(def.actors)) a && a.rig.silence();
    if (def.outro && !C.skipping) { cut({ ...def.outro }); await wait(def.outro.dur * 1000); }
    lightRig(false); C.active = false; document.body.classList.remove('cine', 'letterbox'); if (bokeh) bokeh.enabled = false; C.shot = null;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const waitSkippable = async ms => { const end = performance.now() + ms; while (performance.now() < end && !C.skipping) await wait(100); };
  function update(dt, t) {
    if (!C.active) return;
    setCam(dt); C.lineT += dt;
    const focusA = (C.line && C.actors[C.line.who]) || Object.values(C.actors).find(Boolean); lightRig(true, focusA);
    for (const [name, a] of Object.entries(C.actors)) {
      if (!a || !a.pose) continue;
      const talking = C.line && C.line.who === name;
      let pose = typeof a.pose === 'function' ? a.pose(t, talking) : (Poses[a.pose] || Poses.idle)(t, talking ? 1 : .2);
      if (talking && (a.pose === 'idle' || a.pose === 'armsCrossed')) pose = Poses.talk(t, a.energy || 1);
      a.rig.update(dt, pose, 6);
      if (talking) a.rig.speak(C.line.text, C.lineT); else a.rig.silence();
      a.rig.smile = a.smile ?? 0; a.rig.brow = a.brow ?? 0; a.rig.frown = a.frown ?? 0;
      if (a.lookAt) { /* subtle head turn toward the other speaker */ }
    }
  }
  return { play, update, frame, get active() { return C.active; }, cut, skip() { C.skipping = true; C.skipAt = performance.now(); } };
}
