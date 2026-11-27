# Pear Phone: in-game phone (planned, not built yet)

**Status:** saved for later. Build once the core game runs (traversal, combat and Chapter 1 working in Unreal).

## The idea
Don's phone is a **Pear Phone**. Press a button (Tab on keyboard, D-pad Down on gamepad) and Don raises the phone. It appears on screen in his hand while the game keeps running in the background, slowed slightly. You use it to call people, read texts, see the map, track missions and change settings.

## Look and feel
A clean, modern smartphone style: rounded app icons on a grid, a frosted-glass blur over the city behind it, smooth spring animations, a status bar with time and battery, and a home bar to swipe up.

- **Original design only.** Own logo (a simple pear outline), own icons, own wallpaper and own sounds. Don't use Apple's logo, app icons, fonts or ringtones.
- Wallpaper: a sunset shot of the New Harbor skyline, which the player can change.
- Light and dark mode follow the in-game time of day.
- A hairline crack in the corner of the screen that appears after Chapter 1, because Don is Don.

## Apps

| App | What it does |
|---|---|
| **Contacts** | Call Ms. Okafor, Theo, Kieran, Mum, Lina's family stall (after Chapter 1). Each call is a voiced conversation that changes with story progress. |
| **Messages** | Story texts arrive here: Kieran's chaos updates, Theo's teasing, Mum asking where he is. Some unlock side missions. |
| **Map** | Full city map, waypoint setting, collectibles found. |
| **Jobs** | Current objective, mission log, replay finished missions. |
| **Camera** | Photo mode: pause, free camera, filters, depth of field, hide HUD. Photos saved to a Gallery. |
| **Suit** | Suit upgrades and alternative suits, byte-line strength stats (the famous "two percent"). |
| **Scanner** | Police band. Random city crimes appear as optional activities. |
| **Music** | In-game radio stations while swinging (original or licensed music only). |
| **Settings** | Graphics mode (Ultra / Balanced / MacBook Neo), controls, subtitles, volume. |

## Calls (examples to write later)
- **Kieran:** always about something ridiculous; sometimes gives a real lead by accident.
- **Theo:** a warm big-brother check-in; changes after the Harbor Key reveal.
- **Mum:** "Where are you?" Don has to invent a lie, and the player picks which one, each funnier than the last.
- **Ms. Okafor:** suit tips, story briefings, and later the full Northside story.
- Calls can come in **during gameplay**, with a ringtone and a quick answer/decline button, GTA-style.

## How it'll be built (for later)
- UMG widget `WBP_PearPhone` with an app framework (each app is a child widget).
- A `UPhoneSubsystem` in C++ that stores contacts, messages and call state, and listens to `AMissionDirector` stage changes.
- Calls reuse the dialogue system and the voice files from `VOICE_SCRIPT.md`.
- On MacBook Neo mode, the background blur is lowered to keep 30 fps.
