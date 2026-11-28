// The Pear Phone: Don's in-game phone. Original design (own logo, icons and sounds).
import { TRACKS } from './audio.js';
import { HALF } from './city2.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = { // simple original glyphs
  contacts: '<circle cx="24" cy="18" r="8"/><path d="M8 40c2-9 9-13 16-13s14 4 16 13z"/>',
  messages: '<path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H20l-9 7v-7H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z"/>',
  map: '<path d="M6 10l12-4 12 4 12-4v32l-12 4-12-4-12 4z" fill-opacity=".9"/><path d="M18 6v32M30 10v32" stroke="#000" stroke-opacity=".25" stroke-width="2"/>',
  jobs: '<rect x="8" y="8" width="32" height="34" rx="4"/><path d="M14 18h20M14 25h20M14 32h12" stroke="#000" stroke-opacity=".3" stroke-width="3"/>',
  camera: '<rect x="5" y="13" width="38" height="26" rx="5"/><circle cx="24" cy="26" r="8" fill="#000" fill-opacity=".35"/><rect x="16" y="8" width="14" height="6" rx="2"/>',
  suit: '<path d="M24 6c9 0 15 7 15 16s-6 20-15 20S9 31 9 22 15 6 24 6z"/><path d="M14 22l7 3M34 22l-7 3" stroke="#5ff" stroke-width="3.5" stroke-linecap="round"/>',
  scanner: '<circle cx="24" cy="24" r="17" fill="none" stroke="#fff" stroke-width="3"/><circle cx="24" cy="24" r="9" fill="none" stroke="#fff" stroke-width="3"/><path d="M24 24L37 13" stroke="#fff" stroke-width="3"/>',
  radio: '<rect x="6" y="16" width="36" height="24" rx="5"/><circle cx="17" cy="28" r="6" fill="#000" fill-opacity=".35"/><path d="M12 16L34 6" stroke="#fff" stroke-width="3"/>',
  settings: '<circle cx="24" cy="24" r="8" fill="none" stroke="#fff" stroke-width="5"/><path d="M24 4v8M24 36v8M4 24h8M36 24h8M10 10l6 6M32 32l6 6M38 10l-6 6M16 32l-6 6" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
};
const APPS = [['contacts', 'Contacts', '#34c759'], ['messages', 'Messages', '#30b0ff'], ['map', 'Map', '#7dd36f'], ['jobs', 'Jobs', '#ff9f0a'],
  ['camera', 'Camera', '#8e8e93'], ['suit', 'Suit', '#1f2530'], ['scanner', 'Scanner', '#ff453a'], ['radio', 'the Line FM', '#bf5af2'], ['settings', 'Settings', '#636366']];
export const PEAR = '<svg viewBox="0 0 48 48" class="pear"><path d="M24 10c-2-5 1-8 4-9-1 3-1 6-3 9 8 0 13 7 13 15 0 9-6 19-14 19S10 34 10 25c0-8 6-15 14-15z" fill="currentColor"/></svg>';

export function createPhone(o) {
  const { G, audio, story, settings, saveSettings, city, shards, P, jobs, stats } = o;
  const el = $('phone'), screen = $('pscreen');
  let open = false, app = null, sub = null, call = null, ringing = null, photos = [];
  const threads = { 'Ms. Okafor': [], Theo: [], Kieran: [{ from: 'Kieran', text: 'u coming chicken kingdom or what' }], Mum: [{ from: 'Mum', text: 'Dinner in the oven. Revision going well? x' }], Scanner: [] };
  const unread = new Set(['Kieran', 'Mum']);
  try { photos = JSON.parse(localStorage.getItem('spiderbyte.photos') || '[]'); } catch {}

  function render() {
    if (call) return renderCall();
    if (!app) {
      screen.innerHTML = `<div class="wall"><div class="ptime">${clock()}</div><div class="pdate">New Harbor</div></div>
        <div class="grid">${APPS.map(([k, n, c]) => `<button class="app" data-app="${k}"><span class="ic" style="background:${c}"><svg viewBox="0 0 48 48" fill="#fff">${ICON[k]}</svg>${k === 'messages' && unread.size ? `<i class="badge">${unread.size}</i>` : ''}</span><span class="an">${n}</span></button>`).join('')}</div>`;
      screen.querySelectorAll('.app').forEach(b => b.onclick = () => { audio.fx.tap(); app = b.dataset.app; sub = null; render(); });
      return;
    }
    const title = APPS.find(a => a[0] === app)[1];
    let body = '';
    if (app === 'contacts') body = ['Ms. Okafor', 'Theo', 'Kieran', 'Mum'].map(n => `<button class="row" data-call="${n}"><span class="av">${n[0]}</span><span><b>${n}</b><small>${{ 'Ms. Okafor': 'Mentor · the lab', Theo: 'Brother', Kieran: 'Best mate (unfortunately)', Mum: 'Mum' }[n]}</small></span><span class="callic">☏</span></button>`).join('');
    if (app === 'messages') {
      if (!sub) body = Object.keys(threads).filter(k => threads[k].length).map(k => `<button class="row" data-thread="${esc(k)}"><span class="av">${esc(k[0])}</span><span><b>${esc(k)}${unread.has(k) ? ' •' : ''}</b><small>${esc(threads[k][threads[k].length - 1].text)}</small></span></button>`).join('');
      else { unread.delete(sub); body = `<div class="thread">${threads[sub].map(m => `<p class="${m.from === 'Don' ? 'me' : 'them'}">${esc(m.text)}</p>`).join('')}</div>`; }
    }
    if (app === 'map') body = `<canvas id="pmap" width="300" height="300"></canvas><p class="note">You: cyan arrow · Objective: orange · Shards: small dots (${shards.length} left)</p>`;
    if (app === 'jobs') body = `<div class="card"><small>${esc('Chapter 1 · Boot Sequence')}</small><b>${esc(jobs.current || 'Nothing right now')}</b></div>
      <div class="card"><small>Progress</small><b>${story.S.done ? 'Chapter 1 complete' : 'In progress'}</b><p>${stats.takedowns} silent takedowns · best combo ×${stats.maxCombo} · ${stats.shards}/30 shards · ${stats.crimes} crimes stopped</p></div>`;
    if (app === 'camera') body = `<button class="big" id="pPhoto">Open photo mode</button><p class="note">Space: take photo · F: filter · W/S: zoom · Q/E: height · drag to look · Esc: exit</p>
      <div class="gallery">${photos.map(p => `<img src="${p}" alt="Photo">`).join('') || '<p class="note">No photos yet.</p>'}</div>`;
    if (app === 'suit') body = `<div class="card"><small>Current look</small><b>Homemade mask + hoodie</b><p>Charcoal fabric, lenses printed at Ms. Okafor's lab, silver-marker circuits, held on with tape.</p>
      <button class="big" id="pMask">Mask on / off (M)</button></div>
      <div class="card locked"><small>Locked</small><b>Byte-Line Tech Suit</b><p>Ms. Okafor is still building it. Unlocks later in the story.</p></div>
      <div class="card"><small>Byte-lines</small><b>98% tensile strength</b><p>"Don't think about the other two percent."</p></div>`;
    if (app === 'scanner') body = story.S.done ? `<div class="card"><small>Police band</small><b>Glitch drones robbing a cash machine</b><p>Northside / Midtown border. Three drones.</p><button class="big" id="pCrime">Respond</button></div>`
      : `<div class="card"><small>Police band</small><b>Quiet... for now</b><p>Finish Chapter 1 to unlock random crimes in free roam.</p></div>`;
    if (app === 'radio') body = `<div class="card"><small>Now</small><b>${audio.radioOn ? esc(TRACKS[audio.track].title) : 'Off'}</b><p>${audio.radioOn ? esc(TRACKS[audio.track].artist) : 'Tap a track to play'}</p>
      <div class="btnrow"><button id="pPlay">${audio.radioOn ? 'Pause' : 'Play'}</button><button id="pNext">Next</button></div></div>
      ${TRACKS.map((t, i) => `<button class="row" data-track="${i}"><span class="av">♪</span><span><b>${esc(t.title)}</b><small>${esc(t.artist)} · ${esc(t.note)}</small></span></button>`).join('')}
      <p class="note">All tracks CC0 from OpenGameArt. Free to use; credited anyway.</p>`;
    if (app === 'settings') {
      const seg = (key, opts) => `<div class="seg">${opts.map(([v, n]) => `<button data-set="${key}" data-val="${v}" class="${String(settings[key]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      body = `<label>Graphics (reloads)</label>${seg('quality', [['auto', 'Auto'], ['neo', 'MacBook Neo'], ['low', 'Low'], ['balanced', 'Balanced'], ['high', 'High']])}
        <label>Voices</label>${seg('voices', [[true, 'On'], [false, 'Off']])}
        <label>Music volume</label><input type="range" min="0" max="1" step=".05" value="${settings.music}" data-range="music">
        <label>Effects volume</label><input type="range" min="0" max="1" step=".05" value="${settings.sfx}" data-range="sfx">
        <label>Time of day (free roam)</label>${seg('timeMode', [['auto', 'Cycle'], ['morning', 'Morning'], ['noon', 'Noon'], ['sunset', 'Sunset'], ['night', 'Night']])}
        <label>Weather (free roam)</label>${seg('weather', [['auto', 'Auto'], ['clear', 'Clear'], ['rain', 'Rain'], ['fog', 'Fog']])}
        <label>Invert look</label>${seg('invertY', [[false, 'Off'], [true, 'On']])}`;
    }
    screen.innerHTML = `<div class="bar"><button id="pBack">‹ ${sub ? 'Back' : 'Home'}</button><b>${sub ? esc(sub) : title}</b><span></span></div><div class="body">${body}</div>`;
    $('pBack').onclick = () => { audio.fx.tap(); if (sub) sub = null; else app = null; render(); };
    screen.querySelectorAll('[data-call]').forEach(b => b.onclick = () => placeCall(b.dataset.call));
    screen.querySelectorAll('[data-thread]').forEach(b => b.onclick = () => { sub = b.dataset.thread; render(); });
    screen.querySelectorAll('[data-track]').forEach(b => b.onclick = () => { audio.init(); audio.play(+b.dataset.track); render(); });
    screen.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
      const k = b.dataset.set; let v = b.dataset.val; if (v === 'true') v = true; if (v === 'false') v = false;
      if (k === 'timeMode') o.setTimeMode(v); else if (k === 'weather') o.setWeatherMode(v); else { settings[k] = v; saveSettings(); }
      if (k === 'quality') location.reload(); render(); });
    screen.querySelectorAll('[data-range]').forEach(r => r.oninput = () => { settings[r.dataset.range] = +r.value; saveSettings(); audio.applyVolumes(); });
    const q = id => $(id);
    if (q('pPhoto')) q('pPhoto').onclick = () => o.photo();
    if (q('pMask')) q('pMask').onclick = () => o.toggleMask();
    if (q('pCrime')) q('pCrime').onclick = () => { if (o.startCrime()) close(); };
    if (q('pPlay')) q('pPlay').onclick = () => { audio.init(); audio.radioOn ? audio.stop() : audio.play(audio.track); render(); };
    if (q('pNext')) q('pNext').onclick = () => { audio.init(); audio.next(); render(); };
    if (app === 'map') drawMap();
  }
  function drawMap() {
    const c = $('pmap'); if (!c) return; const g = c.getContext('2d'), S = 300 / (HALF * 2 + 60), mx = x => (x + HALF + 30) * S, mz = z => (z + HALF + 30) * S;
    g.fillStyle = '#2a2d33'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#16384a'; g.fillRect(mx(HALF + 4), 0, 300, 300);
    for (const b of city.buildings) { g.fillStyle = b.kind === 'glass' || b.kind === 'setback' ? '#6d8ba3' : b.kind === 'terrace' ? '#9a6a55' : '#8e8a80'; g.fillRect(mx(b.minX), mz(b.minZ), (b.maxX - b.minX) * S, (b.maxZ - b.minZ) * S); }
    g.fillStyle = '#2ee6d6'; for (const s of shards) g.fillRect(mx(s.position.x) - 1, mz(s.position.z) - 1, 2, 2);
    const m = o.getMarker && o.getMarker(); if (m) { g.fillStyle = '#ff9f0a'; g.beginPath(); g.arc(mx(m.x), mz(m.z), 5, 0, 7); g.fill(); }
    g.save(); g.translate(mx(P.pos.x), mz(P.pos.z)); g.rotate(-P.yaw + Math.PI); g.fillStyle = '#2ee6d6'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.font = '11px Inter, sans-serif'; g.fillText('NORTHSIDE', 110, 270); g.fillText('DOWNTOWN', 115, 120); g.fillText('DOCKS', 262, 150);
  }
  function renderCall() {
    screen.innerHTML = `<div class="call"><span class="av big">${esc(call.who[0])}</span><b>${esc(call.who)}</b><small>${call.state === 'ringing' ? 'Pear Phone call…' : call.state === 'out' ? 'Calling…' : 'On speaker'}</small>
      <div class="btnrow">${call.state === 'ringing' ? '<button class="decline" id="cNo">Decline (N)</button><button class="accept" id="cYes">Answer (Y)</button>' : '<button class="decline" id="cEnd">End</button>'}</div></div>`;
    if ($('cYes')) $('cYes').onclick = () => answer(true); if ($('cNo')) $('cNo').onclick = () => answer(false); if ($('cEnd')) $('cEnd').onclick = () => endCall();
  }
  async function placeCall(who) {
    audio.fx.tap(); call = { who, state: 'out' }; render();
    await new Promise(r => setTimeout(r, 1200)); if (!call) return; call.state = 'live'; render();
    await G.say(story.callScript(who)); endCall();
  }
  function incoming(who) {
    return new Promise(res => {
      const wasOpen = open; call = { who, state: 'ringing', wasOpen }; ringing = res; showPhone(true, true); render();
      let n = 0; const ring = () => { if (!call || call.state !== 'ringing') return; audio.fx.ring(); if (++n < 5) setTimeout(ring, 1700); else answer(false); }; ring();
      $('callToast').innerHTML = `${PEAR}<b>${esc(who)}</b> is calling · <kbd>Y</kbd> answer · <kbd>N</kbd> decline`; $('callToast').classList.add('on');
    });
  }
  function answer(yes) {
    if (!call || call.state !== 'ringing') return; $('callToast').classList.remove('on');
    const res = ringing; ringing = null;
    if (yes) { call.state = 'live'; render(); } else { const w = call.wasOpen; call = null; if (!w) showPhone(false); else render(); }
    res && res(yes);
  }
  function endCall() { if (!call) return; const w = call.wasOpen; call = null; if (!w && open) showPhone(false); else render(); }
  function message(thread, from, text) { (threads[thread] = threads[thread] || []).push({ from, text }); unread.add(thread); audio.fx.message();
    const t = $('callToast'); if (!t.classList.contains('on')) { t.innerHTML = `${PEAR}<b>${esc(from)}</b>: ${esc(text.slice(0, 60))}`; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 4000); }
    if (open && app === 'messages') render(); }
  function showPhone(v, keepState) { open = v; el.classList.toggle('on', v); if (!keepState) o.setGameState(v ? 'phone' : 'play'); if (v) render(); }
  function toggle() { if (call && call.state === 'ringing') return; const st = o.getGameState(); if (!open && st !== 'play') return; showPhone(!open); if (!open) { app = null; sub = null; } }
  function close() { if (open) showPhone(false); app = null; }
  function key(e) { if (e.code === 'Escape') { e.preventDefault(); if (sub) sub = null; else if (app) app = null; else return close(); render(); } if (e.code === 'KeyY') answer(true); if (e.code === 'KeyN') answer(false); }
  function addPhoto(d) { photos.unshift(d); photos = photos.slice(0, 8); try { localStorage.setItem('spiderbyte.photos', JSON.stringify(photos)); } catch {} }
  const clock = () => { const h = o.getHours(), hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
  let mapT = 0;
  function tick(dt) { $('pclock').textContent = clock(); if (open && app === 'map' && (mapT += dt) > .5) { mapT = 0; drawMap(); } }
  return { toggle, close, key, incoming, answer, endCall, message, addPhoto, tick, isOpen: () => open };
}
