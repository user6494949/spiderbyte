// Chapter 1 "Boot Sequence". Original story and dialogue.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const CHAPTER = 'Chapter 1 · Boot Sequence';

export function createStory(G) {
  const S = { stage: 'intro', done: false };
  const L = G.city.landmarks;

  async function run() {
    // ---------- Scene 0: Ledge (cold open) ----------
    S.stage = 'ledge'; G.setTime(18.6, 'clear'); G.setObjective('');
    G.cutscene('ledge'); G.setMask(false);
    await G.cinema('ledge', [
      ['Don', "Hey Theo. It's me. Obviously. I'm on a roof again. Don't tell Mum. She thinks I'm at Kieran's doing \"revision\"."],
      ['Don', "You can see the whole of Northside from up here. All the lights are on. Every single one. I check every night. That's weird, isn't it. Don't answer that."],
      ['Don', "Physio's Thursday, yeah? I'll bring the good crisps. Not the corner shop ones that taste like a wet sock."],
      ['Don', "Anyway. I'm okay. I'm actually really okay. Right, this is long. Bye. Love you. ...That was weird, I'm deleting this. I'm not deleting it. Bye."],
    ]);
    G.phone.message('Theo', 'Theo', 'voice note received at 2:14am 💀 go to sleep donny');

    // ---------- Scene 1: Uplink ----------
    S.stage = 'uplink';
    // hand control straight back: the call plays over gameplay
    G.setMask(true); G.cutscene(null);
    G.say([
      ['Ms. Okafor', "Don. You're on a roof again. I can hear the wind. And you breathing like a broken hoover."],
      ['Don', "It's not a roof, it's a ledge. A ledge is a balcony with ambition."],
      ['Ms. Okafor', "The uplink's finally stable. Come to the lab on Kestrel Avenue before you break something. Or yourself."],
      ['Don', 'Scenic route.'],
      ['Ms. Okafor', 'The last time you took the scenic route you landed in a skip.'],
      ['Don', 'That skip came out of nowhere.'],
    ]);
    G.setObjective("Swing to Ms. Okafor's lab on Kestrel Avenue"); G.setMarker(L.lab);
    G.hint('Hold SHIFT (or right mouse) to swing. Keep holding to chain swings. SPACE to jump.');
    let kieranCalled = false; const t0 = G.missionTime();
    await G.until(() => {
      if (!kieranCalled && G.missionTime() - t0 > 14) { kieranCalled = true; kieranUplink(); }
      return G.player.pos.distanceTo(L.lab) < 9;
    });
    G.setMarker(null);

    // ---------- Scene 2: Diagnostics ----------
    S.stage = 'lab'; G.setTime(19.0);
    await G.cinema('lab', [
      ['Ms. Okafor', 'Hold still. Byte-lines holding at ninety-eight percent.'],
      ['Don', 'And the other two percent?'],
      ['Ms. Okafor', 'The other two percent is you jumping before you look.'],
      ['Don', "Thank you, though. For trusting me with this. I know you didn't build it for a kid."],
      ['Ms. Okafor', "I built it so someone could be where I wasn't. It turned out to be a fifteen-year-old who still can't tie his shoelaces."],
      ['Don', "They're a style choice. ...Wait. What do you mean, where you weren't?"],
      ['Ms. Okafor', 'Another time, Don.'],
      ['Dispatcher', 'All units, multiple unidentified drones over Fulton Market. Shots fired. Civilians on the street.'],
      ['Don', "Fulton Market. Shit. I'm going."],
      ['Ms. Okafor', "The suit isn't armoured. You can't take hits. Keep moving. And if you can, take them quietly before they see you."],
      ['Don', 'Moving is basically my whole personality. Mr. Hollis gave me a detention for it.'],
    ]);

    // ---------- Scene 3: Fulton Market ----------
    S.stage = 'market'; G.setTime(19.4, 'clear');
    G.setObjective('Get to Fulton Market'); G.setMarker(L.market.clone().setY(8));
    await G.until(() => G.player.pos.distanceTo(L.market) < 75);
    const wave = [];
    for (let i = 0; i < 6; i++) wave.push(G.spawnDrone(L.market.clone().add(V(-24 + i * 9, 10 + (i % 2) * 5, -12 + (i % 3) * 10)), { patrol: true }));
    G.city.panic(L.market);
    G.hint("Unaware drones can be taken down silently: get above or behind one and press F. Or just go loud.");
    await G.say([['Don', 'Six drones. Brilliant. Love that for me.']]);
    await G.cinema('market', [['Lina', "My dad's still in the back! The shutter's stuck!"],
      ['Don', "I see you. Stay down. I'm getting him out, I promise."]]);
    G.setObjective('Lift the stuck shutter (hold E next to it)'); G.setMarker(L.shutter.pos.clone().setY(2));
    await G.holdInteract(L.shutter.pos, 'Hold E to lift the shutter', 2.2, p => { L.shutter.mesh.position.y = 1.6 + p * 2.6; });
    G.setMarker(null);
    await G.cinema('market', [['Don', 'Come on... why is this shutter harder than PE?'], ['Lina', "Dad! ...Your suit's a bit tight, innit?"],
      ['Don', "It's aerodynamic. Go on, run. You were really brave. Rude, but brave."]]);
    let kieranMarket = false;
    await G.until(() => {
      const left = G.aliveCount(wave);
      G.setObjective(`Stop the Glitch drones · ${left} left`);
      if (!kieranMarket && left <= 4) { kieranMarket = true; kieranFight(); }
      return left === 0;
    });
    await G.say([
      ['Don', 'Every drone has the same logo. A line, broken in the middle. Bit try-hard, if I\'m honest.'],
      ['Ms. Okafor', 'Wraithline.'], ['Don', 'You say that like you know them.'],
      ['Ms. Okafor', "I know of them. They've been inside the city grid for months. Quiet. Careful. Never like this."],
      ['Don', "Hang on, there's one more. It's not fighting. It's legging it north."],
      ['Ms. Okafor', "Then it's carrying something they care about. Don't lose it."],
    ]);

    // ---------- Scene 4: Courier ----------
    G.setObjective(''); S.stage = 'courier'; G.setTime(19.8);
    let courier, deadline;
    const startChase = () => {
      const path = []; let p = G.player.pos.clone();
      for (let i = 0; i < 9; i++) { p = G.city.rooftop(60, 120, p, 120).add(V(0, 10, 0)); path.push(p.clone()); }
      courier = G.spawnDrone(G.player.pos.clone().add(V(0, 12, 0)).addScaledVector(G.camForward(), 22), { courier: true, path });
      deadline = G.missionTime() + 100; G.music(2);
    };
    startChase();
    await G.say([['Don', "Oh, you're fast. That's fine. I'm faster. I came third on sports day."]]);
    await G.until(() => {
      if (!courier.alive) return true;
      const left = Math.ceil(deadline - G.missionTime());
      G.setObjective(`Catch the courier drone · ${left}s`); G.setMarker(courier.mesh.position);
      if (left <= 0) { G.removeDrone(courier); G.say([['Ms. Okafor', "Signal's gone. No, wait, it's looping back. Again, Don. And cut the corners."]]); startChase(); }
      return false;
    });
    G.setMarker(null); G.music(0); G.setObjective('');

    // ---------- Scene 5: The Harbor Key ----------
    S.stage = 'key'; G.setTime(20.4);
    await G.cinema('key', [
      ['Don', 'Got you! Get in! ...There\'s a drive bolted inside. Someone\'s written on it in marker. "HARBOR KEY". Not exactly James Bond, is it?'],
      ['Ms. Okafor', "...Don't plug that into anything."],
      ['Don', 'Ms. O? What is it?'],
      ['Ms. Okafor', "A master key for the city's power grid. Every substation. Every traffic light. Every hospital generator."],
      ['Ms. Okafor', 'Five years ago someone used a key like that on Northside. I was the engineer on shift. I watched the whole district go dark and I could not stop it.'],
      ['Don', "Northside. Theo was in that. He was in the lift at the station. Nine hours before they got him out."],
      ['Ms. Okafor', "I know, Don. I know who your brother is. I've always known."],
      ['Don', 'You knew? You gave me the suit and you never said?'],
      ['Ms. Okafor', "I didn't know how. I'm so sorry. We'll talk about all of it, I promise. But right now..."],
      ['Don', "I'm not crying. The mask's just damp. ...Why is the sky humming?"],
      ['Ms. Okafor', 'Something heavy just took off two blocks from you. Don, move!'],
    ]);

    // ---------- Scene 6: The Warden ----------
    S.stage = 'warden'; G.setTime(21.2, 'fog');
    const boss = G.spawnDrone(G.player.pos.clone().add(V(0, 22, 0)).addScaledVector(G.camForward(), 40), { warden: true });
    const minions = [];
    await G.say([['Warden', 'ASSET RECOVERY IN PROGRESS. SURRENDER THE KEY.'],
      ['Don', "No. You don't get to turn the lights off again."], ['Don', "...You're a lot bigger than the others, aren't you."]]);
    G.hint('The Warden\'s core is exposed for a moment after it fires. Hit it then for double damage.');
    let called = false;
    await G.until(() => {
      if (boss.alive) {
        G.setObjective(`Take down the Warden · ${Math.max(0, Math.round(boss.hp / boss.max * 100))}%`); G.setMarker(boss.mesh.position);
        if (!called && boss.hp <= boss.max / 2) { called = true;
          for (let i = 0; i < 3; i++) minions.push(G.spawnDrone(boss.mesh.position.clone().add(V(-10 + i * 10, -3, 6)), {}));
          G.say([['Warden', 'THREAT ESCALATION APPROVED. DEPLOYING SUPPORT UNITS.'], ['Don', "You can't just call your mates in! That's well out of order!"],
            ['Ms. Okafor', 'Its core is exposed when it fires. Hit it then. You\'ve got this, Don.']]);
        }
        return false;
      }
      G.setMarker(null);
      const left = G.aliveCount(minions); G.setObjective(`Clear the support drones · ${left} left`); return left === 0;
    });
    await G.say([['Don', "I did it. I actually did it. ...I think I've pulled something in my arse."]]);

    // ---------- Scene 7: The Voice ----------
    G.setObjective(''); S.stage = 'voice'; G.setTime(21.6, 'rain');
    await G.cinema('voice', [
      ['The Voice', 'That was genuinely impressive.'],
      ['Don', 'Who is this? How are you on this channel?'],
      ['The Voice', 'Wraithline is on every channel. Keep the drive, little spider. It was a copy.'],
      ['The Voice', "Say hello to Theo for us, Don. Tell him we're sorry about the lift."],
      ['Don', "Don't. Don't you dare say his name."],
      ['The Voice', 'See you around New Harbor.'],
      ['Don', '...They know my name. They know Theo.'],
      ['Ms. Okafor', "Come to the lab. Now. We're changing every key you own, and then I'm telling you everything."],
    ]);

    // ---------- Scene 8: Epilogue ----------
    S.stage = 'epilogue'; G.setTime(2.2, 'clear'); G.cutscene('ledge'); G.setMask(false);
    G.phone.message('Kieran', 'Kieran', 'ricky has been sick in a second hood. unclear whose hood. come back');
    await G.cinema('theo', [
      ['Theo', "Donny. It's two in the morning. Why are you sending me voice notes about crisps? And why'd you say love you and then panic like a little divvy?"],
      ['Theo', "Mum says you've been out loads. Says you look knackered. Whatever it is, you don't have to carry it on your own, yeah? You never did."],
      ['Theo', "Thursday. Good crisps. Don't be late, or I'm telling Kieran about the time you cried at a dog food advert."],
    ]);
    await G.cinema('ledge', [
      ['Don', 'It was a really sad advert. The dog was old.'],
      ['Don', 'Every single one stays on. I promise.'],
    ]);
    G.setMask(true); G.cutscene(null); S.stage = 'freeroam'; S.done = true;
    G.chapterComplete();
    G.setObjective('Free roam: explore New Harbor. Open the Pear Phone (TAB) for crimes, music and more.');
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
