# Spiderbyte — Chapter 1 "Boot Sequence": Voice Script

Every spoken line in Chapter 1, in play order. Each line has a **file name** (save the generated audio with exactly that name), the **speaker**, a **direction** (how it should feel) and the **line**.

Words in square brackets such as `[sighs]`, `[laughs softly]` or `[whispers]` are delivery cues. ElevenLabs' newest model (v3) can act many of them out. On older models, delete the brackets and put the feeling into the direction instead.

---

## The cast and voice design prompts

Paste these into ElevenLabs **Voice Design** to create each voice. Nothing needs recording.

| Character | Who they are | Voice design prompt |
|---|---|---|
| **Don** (15) | Funny, fast-talking, kind. Jokes when he's scared. | "Teenage boy, about 15, light warm voice that hasn't fully deepened, quick and playful, cracks slightly when emotional, natural and unpolished." |
| **Ms. Adaeze Okafor** (40s) | Don's mentor. Built the suit. Former city grid engineer. Dry, protective, carrying guilt. | "Woman in her late 40s, Nigerian-British accent, low and calm, precise, dry humour, warmth underneath." |
| **Theo** (20) | Don's older brother. Uses a wheelchair since the Northside Blackout. Sharp, teasing, never bitter in front of Don. | "Young man around 20, relaxed and teasing, slightly husky, big-brother confidence, gentle when serious." |
| **The Voice** (Wraithline) | Leader of Wraithline. Never raises their voice. | "Calm, soft-spoken, androgynous adult voice, unsettlingly polite, slight digital shimmer." Add a light robotic/filter effect in Unreal. |
| **The Warden** | Wraithline's heavy enforcer drone. | "Deep synthetic announcer voice, flat, mechanical, loud." |
| **Dispatcher** | Police radio. | "Middle-aged dispatcher, tired but professional, radio-compressed." |
| **Lina** (11) | A kid who helps at her family's fruit stall at Fulton Market. | "Girl about 11, brave but shaky, slightly out of breath." |

---

## Scene 0: Cold open, "Ledge"
*Sunset over New Harbor. Don sits on the edge of a tower, mask off, recording a voice message on his phone.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S00_01` | Don | Quiet, wind around him, half-smiling | Hey, Theo. It's me. Obviously. [laughs softly] I'm on a roof again. Don't tell Mum. |
| `C1_S00_02` | Don | Wistful, looking out at the city | You can see the whole of Northside from up here. All the lights are on. Every single one. I check, every night. Is that weird? That's probably weird. |
| `C1_S00_03` | Don | Lighter, trying to cheer himself up | Anyway. Physio's Thursday, right? I'll come. I'll even bring the good crisps. The ones you pretend you don't like. |
| `C1_S00_04` | Don | Soft, then catching himself | I just... wanted to say I'm okay. I'm actually really okay. [pause] Okay, this message is getting long. Bye. Love you. Bye. |

---

## Scene 1: "Uplink"

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S01_01` | Ms. Okafor | Over comms, unimpressed | Don. You're on the roof again, aren't you? I can hear the wind on your mic. |
| `C1_S01_02` | Don | Caught out, grinning | Define "roof". Technically I'm on a ledge. A ledge is like a balcony with ambition. |
| `C1_S01_03` | Ms. Okafor | Fighting a smile | The suit's uplink is finally stable. Before you test it on the entire skyline, come to the lab. Kestrel Avenue. |
| `C1_S01_04` | Don | Pulling the mask on, excited | On my way. Taking the scenic route. |
| `C1_S01_05` | Ms. Okafor | Sighs | There is no other route with you. |

**Swing barks** (the game picks one at random during the first few swings):

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S01_B1` | Don | Exhilarated, wind rushing | Woooo-hoo! Okay, okay, that never gets old! |
| `C1_S01_B2` | Don | Breathless laugh | Hi, pigeons! Sorry, pigeons! |
| `C1_S01_B3` | Don | Mid-fall, slight panic, then relief | Anchor, anchor, anchor... got it. Totally meant to do that. |
| `C1_S01_B4` | Ms. Okafor | Dry | Your heart rate just hit one-ninety. |
| `C1_S01_B5` | Don | Defensive | That's my resting heart rate. For a superhero. |

---

## Scene 2: "Diagnostics"
*The lab rooftop. Warm light from a skylight. Antennas and tools everywhere.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S02_01` | Ms. Okafor | Focused, reading data | Hold still. [typing] Byte-lines holding at ninety-eight percent tensile strength. |
| `C1_S02_02` | Don | Curious | And the other two percent? |
| `C1_S02_03` | Ms. Okafor | Pointed | The other two percent is why I'd like you to look at the anchor before you jump. |
| `C1_S02_04` | Don | Softer, sincere | Hey. Thank you. For trusting me with this. I know you didn't build it for a kid. |
| `C1_S02_05` | Ms. Okafor | Pause. Gentler than usual, a little sad | I built it so that someone could be where I wasn't. [beat] That someone turned out to be fifteen and allergic to stairs. |
| `C1_S02_06` | Don | Picking up on the weight in her voice | ...Where you weren't? |
| `C1_S02_07` | Ms. Okafor | Closing the subject | Another time, Don. |
| `C1_S02_08` | Dispatcher | Radio crackle, urgent | All units, multiple unidentified drones over Fulton Market. Shots fired. Civilians on the street. Repeat, civilians on the street. |
| `C1_S02_09` | Don | Joking voice gone, immediately serious | Fulton Market. That's ten blocks. I'm going. |
| `C1_S02_10` | Ms. Okafor | Fast, worried | Don, the suit isn't armoured. You can't take hits. Keep moving and let them miss. |
| `C1_S02_11` | Don | Determined | Then I won't stop moving. |

---

## Scene 3: "Fulton Market"
*Stalls on fire, people running, red drone lights sweeping the street.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S03_01` | Don | Arriving, taking it in, tense | Okay. Six of them. Very loud, very rude, very shiny. |
| `C1_S03_02` | Lina | Terrified, shouting from under a stall | My dad's still in the back! Please! The shutter's stuck! |
| `C1_S03_03` | Don | Reassuring, calm for her | Hey, I see you. Stay down, okay? I'm getting him out. I promise. |
| `C1_S03_04` | Don | Straining, lifting | Come... on... [grunts] Shutters are not designed for dramatic rescues! |
| `C1_S03_05` | Lina | Crying with relief | Dad! |
| `C1_S03_06` | Don | Warm, quick | Go, go. Head for the subway. You were really brave. |

**Combat barks** (random during the fight):

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S03_B1` | Don | Mid-punch, grunt | Hah! |
| `C1_S03_B2` | Don | Cocky | Who designs a drone with a big red "hit me here" light? |
| `C1_S03_B3` | Don | Dodging, startled | Whoa, whoa! Personal space! |
| `C1_S03_B4` | Don | Combo finisher, triumphant | And... down you go! |
| `C1_S03_B5` | Don | Hurt, sharp intake of breath | Agh! Okay. Okay. That one stung. |
| `C1_S03_B6` | Don | Low health, struggling, genuinely scared | Ms. O... the suit's flashing red. Is red bad? Red feels bad. |
| `C1_S03_B7` | Ms. Okafor | Low health response, steady, grounding him | Breathe. Get high, get distance, then come back. You're faster than they are. |
| `C1_S03_B8` | Don | Using focus to heal, exhale of relief | Okay... okay. Back in it. |
| `C1_S03_B9` | Don | Stun shot | Stick around! |

**After the fight:**

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S03_07` | Don | Out of breath, examining wreckage | Every drone has the same mark on the hull. A line, broken in the middle. |
| `C1_S03_08` | Ms. Okafor | A long pause. Her voice drops | Wraithline. |
| `C1_S03_09` | Don | Uneasy | You say that like you know them. |
| `C1_S03_10` | Ms. Okafor | Guarded | I know of them. They've been inside the city grid for months. Quiet. Careful. Never like this. |
| `C1_S03_11` | Don | Alarmed | Wait. There's one more. It's not shooting, it's running. North. |
| `C1_S03_12` | Ms. Okafor | Urgent | Then it's carrying something they care about. Don't lose it. |

---

## Scene 4: "Courier"

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S04_01` | Don | Launching into the chase | Oh, you're fast. That's fine. I'm faster. Probably. |
| `C1_S04_B1` | Don | Closing in | Come here, come here, come here! |
| `C1_S04_B2` | Don | It jinks away, frustrated | Did it just juke me? A drone just juked me. |
| `C1_S04_B3` | Ms. Okafor | Tactical | It's hugging the rooftops. Cut the corners, don't follow its line. |
| `C1_S04_B4` | Don | Swinging hard, laughing despite himself | This is the best and worst night of my life! |
| `C1_S04_FAIL` | Ms. Okafor | Time ran out, then a flicker of hope | Signal's gone dark. No, wait. It's looping back. Again, Don. Cut the corners. |
| `C1_S04_02` | Don | Catching it, grunting | Got you! |

---

## Scene 5: "The Harbor Key"
*Don, on a quiet rooftop, pries open the courier drone. The emotional centre of the chapter.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S05_01` | Don | Puzzled | There's a drive bolted inside. Someone's written on it in marker. "HARBOR KEY". |
| `C1_S05_02` | Ms. Okafor | Very quiet, shaken | ...Don't plug that into anything. |
| `C1_S05_03` | Don | Worried by her tone | Ms. O? What is it? |
| `C1_S05_04` | Ms. Okafor | Slow, heavy, each word costing her | It's a master credential for the city's power grid. Every substation. Every traffic light. Every hospital generator. |
| `C1_S05_05` | Ms. Okafor | Barely holding together | Five years ago someone used a key like that on Northside. I was the engineer on shift. I watched the whole district go dark from a control room, and I couldn't stop it. |
| `C1_S05_06` | Don | Stunned, then his voice cracking | Northside. [breath] Theo was in that. He was in the lift at the station when the power went. They didn't get him out for nine hours. |
| `C1_S05_07` | Ms. Okafor | Gentle, broken | I know, Don. I know who your brother is. I've always known. |
| `C1_S05_08` | Don | Hurt, confused, angry | You knew? And you never... You gave me the suit, and you never said? |
| `C1_S05_09` | Ms. Okafor | Honest, tearful but steady | I didn't know how. I'm sorry. I'm so sorry. [beat] We will talk about this. All of it. I promise you. But right now... |
| `C1_S05_10` | Don | Hears something, wiping his face, back on guard | Why is the sky humming? |
| `C1_S05_11` | Ms. Okafor | Snapping into alarm | Something heavy just lifted off a rooftop two blocks from you. Don, move! |

---

## Scene 6: "The Warden"

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S06_01` | Warden | Booming, mechanical | ASSET RECOVERY IN PROGRESS. SURRENDER THE KEY. |
| `C1_S06_02` | Don | Defiant, the hurt from Scene 5 turning into fire | No. Not this time. You don't get to turn the lights off again. |
| `C1_S06_B1` | Don | Dodging a volley | That is a lot of lasers! |
| `C1_S06_B2` | Don | Landing a hit, angry | That's for Northside! |
| `C1_S06_B3` | Warden | Damaged, glitching | INTEGRITY... COMPROMISED. RECALCULATING. |
| `C1_S06_03` | Warden | At half health | THREAT ESCALATION APPROVED. DEPLOYING SUPPORT UNITS. |
| `C1_S06_04` | Don | Exasperated | You can't just call your friends. That's my move. |
| `C1_S06_05` | Ms. Okafor | Fierce encouragement | Its core is exposed when it fires. Hit it then. You've got this, Don. |
| `C1_S06_06` | Don | Final blow, a scream of effort | Stay... DOWN! |
| `C1_S06_07` | Don | Silence. Then a shaky exhale, almost a laugh, almost a sob | I did it. I actually... I did it. |

---

## Scene 7: "The Voice"
*Don's comms crackle. A new voice cuts in, calm and close, like someone sitting right beside him.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S07_01` | The Voice | Soft, almost admiring | That was genuinely impressive. |
| `C1_S07_02` | Don | Startled | Who is this? How are you on this channel? |
| `C1_S07_03` | The Voice | Amused, unhurried | Wraithline is on every channel. Keep the drive, little spider. It was a copy. We have what we need. |
| `C1_S07_04` | The Voice | Quieter, cruelly gentle | Say hello to Theo for us, Don. Tell him we're sorry about the lift. |
| `C1_S07_05` | Don | Terror, then rage, his voice breaking | Don't. Don't you dare say his name. |
| `C1_S07_06` | The Voice | Fading out, light | See you around New Harbor. |
| `C1_S07_07` | Don | Hollow, barely a whisper | ...They know my name. They know Theo. |
| `C1_S07_08` | Ms. Okafor | Urgent but calm, a protector | Don. Listen to me. Come to the lab, right now. We're changing every key you own, and then we're going to sit down, and I'm going to tell you everything. |

---

## Scene 8: Epilogue, "Message"
*Late night. Don sits on the Northside tower from the opening, mask in his hands. His phone buzzes: a voice message from Theo.*

| File | Speaker | Direction | Line |
|---|---|---|---|
| `C1_S08_01` | Theo | Sleepy, teasing, warm | Donny. It's two in the morning. Why are you sending me voice notes about crisps? |
| `C1_S08_02` | Theo | Softening, more serious | Mum says you've been out a lot. Says you look tired. [pause] Whatever it is, you don't have to carry it on your own, yeah? You never did. |
| `C1_S08_03` | Theo | Light again, the big brother | Thursday. Good crisps. Don't be late, or I'm telling everyone about the time you cried at a dog food advert. |
| `C1_S08_04` | Don | Alone. Laughs through tears, very quietly | It was a really sad advert. |
| `C1_S08_05` | Don | Looking out at the lights of Northside. Quiet resolve | Every single one stays on. I promise. |

*Mask on. He steps off the ledge. Title card: **SPIDERBYTE**.*

---

## Free-roam barks (after Chapter 1)

| File | Speaker | Direction | Line |
|---|---|---|---|
| `FR_B1` | Don | Collecting a data shard, pleased | Ooh, shiny. Mine. |
| `FR_B2` | Don | Data shard | Another one. Ms. O is going to love this. Or lecture me. Probably both. |
| `FR_B3` | Don | Idle on a rooftop, peaceful | ...It's actually really pretty up here. |
| `FR_B4` | Don | Long fall, laughing | Okay, that was too high, that was too high... and we're fine! |
| `FR_B5` | Ms. Okafor | Checking in, kind | Still out there? Don't forget to eat something that isn't a vending machine. |
| `FR_B6` | Don | Wall-run, effort | Up, up, up... and over! |

---

**Total:** about 110 lines. Chapter 1 has roughly 45 minutes of play, and this gives about 7 minutes of voiced dialogue.
