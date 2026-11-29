// Sound: synthesised effects, CC0 radio tracks, and British text-to-speech voices.
export const TRACKS = [
  { file: 'audio/final-hour.mp3', title: 'Final Hour', artist: 'isaiah658', note: 'old-school jungle' },
  { file: 'audio/black-diamond.mp3', title: 'Black Diamond', artist: 'Joth', note: 'liquid drum & bass' },
  { file: 'audio/hyper-ultra-racing.mp3', title: 'Hyper Ultra-Racing', artist: 'cynicmusic', note: 'cinematic drum & bass' },
];

export function createAudio(settings) {
  let ctx = null, master, sfx, noiseBuf, wind, windGain, windFilter, rain, rainGain, amb, ambGain;
  const music = new Audio(); music.loop = false; music.preload = 'auto';
  let track = 0, radioOn = false;
  music.addEventListener('ended', () => { if (radioOn) next(); });

  function init() {
    if (ctx) { ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ctx.createGain(); master.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (filterType, freq, q) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(sfx); s.start(); return [g, f]; };
    [windGain, windFilter] = loop('bandpass', 500, .7);
    [rainGain] = loop('highpass', 2500, .3);
    [ambGain] = loop('lowpass', 300, .5);
    applyVolumes();
  }
  function applyVolumes() {
    if (sfx) sfx.gain.value = settings.sfx;
    music.volume = settings.music;
  }
  function env(node, a, peak, d) { const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(peak, ctx.currentTime + a);
    g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + a + d); node.connect(g); g.connect(sfx); return g; }
  function noise(dur, type, freq, peak, a = .005) {
    if (!ctx) return; const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    s.connect(f); env(f, a, peak, dur); s.start(); s.stop(ctx.currentTime + a + dur + .05); return f;
  }
  function tone(type, f0, f1, dur, peak) {
    if (!ctx) return; const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), ctx.currentTime + dur); env(o, .005, peak, dur); o.start(); o.stop(ctx.currentTime + dur + .05);
  }
  const fx = {
    thwip() { const f = noise(.12, 'bandpass', 2400, .35); if (f) f.frequency.exponentialRampToValueAtTime(5200, ctx.currentTime + .1); tone('triangle', 1400, 2600, .08, .08); },
    punch(heavy) { tone('sine', heavy ? 120 : 160, 45, heavy ? .25 : .15, heavy ? .9 : .6); noise(.08, 'lowpass', 1600, .5); },
    whoosh() { const f = noise(.25, 'bandpass', 600, .25, .05); if (f) f.frequency.exponentialRampToValueAtTime(1600, ctx.currentTime + .25); },
    laser() { tone('sawtooth', 1500, 300, .18, .12); },
    boom() { noise(.9, 'lowpass', 500, .9); tone('sine', 90, 30, .6, .7); },
    hurt() { tone('square', 220, 110, .15, .12); noise(.12, 'lowpass', 900, .3); },
    pickup() { tone('sine', 880, 1760, .12, .2); setTimeout(() => tone('sine', 1320, 2640, .12, .15), 70); },
    tap() { tone('sine', 1200, 1100, .04, .08); },
    land() { noise(.12, 'lowpass', 400, .35); },
    stun() { tone('triangle', 600, 2400, .25, .18); noise(.2, 'highpass', 3000, .15); },
    takedown() { tone('sine', 200, 60, .3, .8); noise(.15, 'lowpass', 2000, .4); },
    alert() { tone('square', 880, 880, .08, .08); setTimeout(() => tone('square', 1175, 1175, .1, .08), 90); },
    // Pear Phone ringtone: an original little four-note marimba phrase
    ring() { [659, 784, 988, 784].forEach((f, i) => setTimeout(() => { tone('sine', f, f * .995, .22, .25); tone('triangle', f * 2, f * 2, .1, .05); }, i * 150)); },
    message() { tone('sine', 1046, 1046, .09, .18); setTimeout(() => tone('sine', 1568, 1568, .12, .14), 110); },
    shutter() { noise(.05, 'highpass', 4000, .5); setTimeout(() => noise(.05, 'highpass', 3000, .4), 60); },
  };
  function setLoops(speed, isRain, inCity) {
    if (!ctx) return; const s = Math.min(1, speed / 45);
    windGain.gain.setTargetAtTime(s * s * .55, ctx.currentTime, .15); windFilter.frequency.setTargetAtTime(300 + s * 1400, ctx.currentTime, .2);
    rainGain.gain.setTargetAtTime(isRain ? .09 : 0, ctx.currentTime, .5); ambGain.gain.setTargetAtTime(inCity ? .12 : .04, ctx.currentTime, .8);
  }
  function play(i) { track = (i + TRACKS.length) % TRACKS.length; music.src = TRACKS[track].file; applyVolumes(); radioOn = true; music.play().catch(() => {}); }
  function next() { play(track + 1); }
  function stop() { radioOn = false; music.pause(); }

  // ---- voices (browser text-to-speech, British where available) ----
  const synth = window.speechSynthesis;
  let gbVoices = [];
  const loadVoices = () => { if (!synth) return; const v = synth.getVoices(); gbVoices = v.filter(x => /en[-_]GB/i.test(x.lang)); if (!gbVoices.length) gbVoices = v.filter(x => /^en/i.test(x.lang)); };
  if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }
  const male = v => /daniel|arthur|oliver|george|male|harry|rishi/i.test(v.name), female = v => /kate|serena|stephanie|martha|female|libby|sonia|fiona|moira/i.test(v.name);
  const PROFILE = {
    Don: { pick: male, pitch: 1.35, rate: 1.12 }, Kieran: { pick: male, pitch: 1.45, rate: 1.22 }, Theo: { pick: male, pitch: 1.05, rate: 1.02 },
    'Ms. Okafor': { pick: female, pitch: .92, rate: .98 }, Mum: { pick: female, pitch: 1.05, rate: 1.05 }, Lina: { pick: female, pitch: 1.6, rate: 1.15 },
    'The Voice': { pick: male, pitch: .55, rate: .86 }, Warden: { pick: male, pitch: .2, rate: .82 }, Dispatcher: { pick: female, pitch: .95, rate: 1.1 }, Thief: { pick: male, pitch: .8, rate: 1.25 },
  };
  function speak(who, text) {
    return new Promise(res => {
      const ms = Math.max(1800, text.length * 62);
      if (!settings.voices || !synth) { setTimeout(res, ms); return; }
      const clean = text.replace(/\[[^\]]*\]/g, '').replace(/\*/g, '');
      const u = new SpeechSynthesisUtterance(clean), p = PROFILE[who] || PROFILE.Don;
      const v = gbVoices.find(p.pick) || gbVoices[0]; if (v) u.voice = v; u.lang = v ? v.lang : 'en-GB';
      u.pitch = p.pitch; u.rate = p.rate; u.volume = Math.min(1, settings.voice);
      // never shorter than a comfortable reading time, even if the voice ends early or is missing
      const minT = performance.now() + Math.max(1600, text.length * 45);
      let done = false; const fin = () => { if (done) return; done = true; const wait = minT - performance.now(); setTimeout(res, Math.max(0, wait)); };
      u.onend = fin; u.onerror = fin; setTimeout(fin, ms + 2500);
      synth.cancel(); synth.speak(u);
    });
  }
  function hush() { if (synth) synth.cancel(); }
  return { init, fx, setLoops, play, next, stop, speak, hush, applyVolumes, get track() { return track; }, get radioOn() { return radioOn; }, music };
}
