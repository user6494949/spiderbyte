// Chapter 1 "Boot Sequence". Original story and dialogue.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const CHAPTER = 'Chapter 1 · Boot Sequence';

export function createStory(G) {
  const S = { stage: 'intro', done: false };
  const L = G.city.landmarks;

  async function run() {
    // ---------- Cold open: the ledge (short) ----------
    S.stage = 'ledge'; G.setTime(21.4, 'clear'); G.setObjective('');
    G.cutscene('ledge'); G.setMask(false);
    await G.cinema('ledge', [
      ['Don', "Hey Theo. It's me. I'm on a roof again. Don't tell Mum, she thinks I'm at Kieran's doing \"revision\"."],
      ['Don', "Physio's Thursday, yeah? I'll bring the good crisps. Not the corner shop ones that taste like a wet sock. Right. Love you. Bye."],
    ]);
    G.phone.message('Theo', 'Theo', 'go to sleep donny 💀');
    G.setMask(true); G.cutscene(null);

    // ---------- Mission 1: Night Shift ----------
    S.stage = 'nightshift';
    G.say([
      ['Lina', "Don? Don, are you near the market? Some bloke on a moped just nicked my phone out my hand. My whole life's on there!"],
      ['Don', "On my way. Literally swinging. Don't ask."],
    ]);
    G.setObjective('Get to Fulton Market'); G.setMarker(L.market.clone().setY(3));
    G.hint('Hold SHIFT to swing — keep holding to chain swings. Let go on the way UP for a boost. Move the mouse to steer.');
    await G.until(() => G.player.pos.distanceTo(L.market) < 26);
    G.setMarker(null);

    // route: out of the market, round the terraces, up to the dual carriageway on the north edge, then east
    const R = [[2, 4], [3, 4], [3, 5], [1, 5], [1, 6], [4, 6], [6, 6]].map(([i, j]) => G.street(i, j));
    let caught = false, tries = 0;
    while (!caught) {
      tries++;
      const result = await new Promise(res => {
        G.chase.start(R, ok => res(ok));
        G.setMarker(G.chase.mesh.position);
        if (tries === 1) G.say([['Don', "Oi! Red moped! That's not your phone, mate!"], ['Ms. Okafor', "Web the back wheel. Three good hits and it's over. Or get close and grab him."]]);
        else G.say([['Ms. Okafor', "He's doubled back to the market. Second chance, Don. Cut the corners."]]);
        G.hint('Q: web the back wheel (within 28 m) — three hits stops him. F: grab him up close.');
      });
      caught = result;
      if (!caught) { G.setMarker(null); G.setObjective("Lost him. Get ready, he's looping back..."); await G.say([['Ms. Okafor', "He's on the dual carriageway. Gone. ...No, wait. Cameras have him looping back. Get ready."]]); G.player.pos.copy(G.street(2, 3).add(V(0, 30, 0))); G.player.vel.set(0, 0, 0); }
    }
    G.setMarker(null); G.setObjective('');
    G.music(0);
    await G.say([
      ['Don', "Right. You're going to sit there, in your little web, and think about what you've done."],
      ['Thief', "It's a loan, bruv! I was gonna give it back!"],
      ['Don', "You're gonna give it back now. Look at that. Teamwork."],
    ]);
    G.setObjective('Take the phone back to Lina at Fulton Market'); G.setMarker(L.market.clone().setY(3));
    await G.until(() => G.player.pos.distanceTo(L.market) < 22);
    G.setMarker(null); G.setObjective('');
    await G.cinema('market', [
      ['Lina', "You actually got it back! The screen's not even cracked. Well. It was already cracked. It's not MORE cracked."],
      ['Don', "Bit of web on it. Comes off with warm water. Probably."],
      ['Lina', "...Why did that come out of your wrist?"],
      ['Don', "Gym."],
    ]);
    S.stage = 'freeroam'; S.done = true;
    G.chapterComplete && G.chapterComplete();
    G.say([['Ms. Okafor', "Nice work tonight. Get some sleep. Northside's power grid is acting strange again, and I don't like it."]]);
    G.setObjective('Next mission — Blackout — coming in the next update. Free roam New Harbor (TAB for the Pear Phone).');
  }

  async function kieranUplink() {
    const answered = await G.phone.incoming('Kieran');
    if (!answered) { G.phone.message('Kieran', 'Kieran', 'rude. declined. after everything we\'ve been through'); return; }
    await G.say([
      ['Kieran', "Donny! Chicken Kingdom, yeah? Ricky reckons he can eat forty wings. He's on twelve and he's gone grey, bruv."],
      ['Don', "Can't, mate! Busy!"], ['Kieran', 'Why does it sound like you\'re in a wind tunnel?'],
      ['Don', "I'm on a bus. With the windows open. It's a very windy bus."],
      ['Kieran', "You've been on a lot of windy buses lately. Bit suspicious, innit."],
    ]);
    G.phone.endCall();
  }
  async function kieranFight() {
    const answered = await G.phone.incoming('Kieran');
    if (!answered) { G.phone.message('Kieran', 'Kieran', 'ricky has been sick in his hood. he\'s still wearing it. like a little sick pouch'); return; }
    await G.say([
      ['Kieran', "Donny! Ricky's been sick in his hood. He's still wearing it. Like a little sick pouch."],
      ['Don', "Kieran, I literally cannot talk right now!"], ['Kieran', 'Is that lasers?'],
      ['Don', "It's my Xbox."], ['Kieran', 'You said your Xbox broke.'], ['Don', 'It got better! Bye!'],
    ]);
    G.phone.endCall();
  }

  // Calls you place from the Pear Phone: they change as the story moves on.
  function callScript(who) {
    const st = S.stage, early = ['ledge', 'uplink', 'lab'].includes(st);
    const T = {
      'Ms. Okafor': early ? [['Ms. Okafor', "Kestrel Avenue, Don. The big building with the antennas. Follow the marker."], ['Don', 'Yes boss.']]
        : S.done ? [['Ms. Okafor', "Changing your keys now. Go home soon. Eat something that isn't from a vending machine."], ['Don', 'I had a Twix. That\'s got a biscuit in it. That\'s basically a meal.']]
        : [['Ms. Okafor', "I'm watching your vitals. Focus. Talk later."]],
      Theo: S.done ? [['Theo', "Two calls in one night? You alright, Donny?"], ['Don', 'Yeah. Just wanted to hear you be annoying.'], ['Theo', "Always. Go to bed."]]
        : [['Theo', "Whatever you're doing, Mum's asked me three times where you are."], ['Don', "Tell her I'm revising."], ['Theo', 'On a Saturday night? She won\'t buy that. I\'ll say you\'re at Kieran\'s.']],
      Kieran: [['Kieran', 'Settle something. One horse-sized pigeon or a hundred pigeon-sized horses?'], ['Don', "...A hundred tiny horses. Obviously."],
        ['Kieran', "Wrong. You've changed, man."]],
      Mum: [['Mum', 'Where are you? And don\'t say Kieran\'s, I rang his mum.'], ['Don', "I'm... at the library."], ['Mum', 'At this time? Home by eleven. I mean it, Donovan.']],
    };
    return T[who] || [['Don', 'No answer.']];
  }
  return { S, run, callScript };
}
