# Spiderbyte (Unreal Engine 5)

Spiderbyte is an original open-world action game. **Don**, a 15-year-old coder, swings through the city of New Harbor on glowing *byte-lines* spun by an experimental suit. This repository holds all of the game's code, its config and the setup guides. The photoreal art comes from free Epic assets that you add in the editor (step 3).

| Priority | What gives it |
|---|---|
| 1. Realism | Lumen GI and reflections, Nanite, virtual shadow maps, TSR, a MetaHuman Don, a filmic camera (`docs/REALISM.md`) |
| 2. City design | Epic's free **City Sample**: a photoscanned city with Mass AI traffic and crowds |
| 3. Mechanics | Pendulum swinging, wall-run, wall-jump, zip, lunge combos, stun shots, i-frame dodges, threat warning (`Source/Spiderbyte`) |
| 4–5. Story and dialogue | Chapter 1 "Boot Sequence" (`MissionDirector.cpp`, `docs/STORY.md`) |
| Website | Pixel Streaming 2 (`web/`, `docs/WEBSITE.md`); the plugin is off by default and is switched on only for the stream-server build |
| MacBook Neo | `-NeoMode` performance profile, auto-detected on 8 GB Macs (`SpiderbytePerformance.cpp`) |

## Status
The code was written for **UE 5.6** but has **not been compiled or played**: Unreal can't run in the environment it was written in. Expect a few small compile fixes on the first build, especially on a newer engine version.

## Setup (Windows PC with an NVIDIA RTX GPU recommended; Apple-silicon Mac works)
1. Install **Unreal Engine 5.8** from the Epic Games Launcher (on Mac you also need Xcode; on Windows, Visual Studio 2022 with "Game development with C++").
2. Get the free **City Sample** project from Fab and create a project from it. It's a large download (around 100 GB once built).
3. Add the free assets:
   * **MetaHuman Creator**: build Don using `docs/DON_METAHUMAN.md`, then add him to the City Sample project through Quixel Bridge / Fab.
   * **Game Animation Sample** (Fab, free): motion-matched locomotion. Migrate its `Characters` and `Blueprints` folders.
4. Add this code to the City Sample project:
   * Copy `Source/Spiderbyte` into `CitySample/Source/`.
   * In `CitySample.uproject`, add `{ "Name": "Spiderbyte", "Type": "Runtime", "LoadingPhase": "Default" }` to `Modules` and enable the `CableComponent` and `PixelStreaming2` plugins.
   * Add `"Spiderbyte"` to `ExtraModuleNames` in both of CitySample's `*.Target.cs` files.
   * Right-click the `.uproject` and choose **Generate project files**, then build `CitySampleEditor` in Development Editor.
5. Open `Small_City_LVL` and save a copy as `/Game/Spiderbyte/Maps/NewHarbor`. In **World Settings → GameMode Override**, pick `SpiderbyteGameMode`.
6. Create **BP_Don** at `/Game/Spiderbyte/Characters/BP_Don` with parent class `DonCharacter`. Copy the MetaHuman's Body/Face/Torso/Legs/Feet components into it. Set the Anim class to a Blueprint child of `DonAnimInstance`. Implement `OnMaskChanged` so the mask mesh shows and the face hides.
7. Optionally place Target Points tagged `SB_LabRoof`, `SB_FultonMarket`, `SB_WardenArena` and `SB_CourierPath_0`…`7` to hand-pick mission locations. Without them, the game finds rooftops automatically.
8. Press Play.

## Controls
| Action | Keyboard / mouse | Gamepad |
|---|---|---|
| Move / look | WASD / mouse | Sticks |
| Swing (hold; keep holding to chain) | Shift or right mouse | RT |
| Jump / double jump / wall-jump | Space | A / Cross |
| Wall-run | Hold forward into a wall | — |
| Zip to the point you're looking at | E | LT |
| Strike (lunges to targets, 4-hit combo) | Left mouse / F | X / Square |
| Stun shot | Q | RB |
| Dodge (reward for dodging on the red warning) | C / Alt | B / Circle |
| Heal (full focus bar) | R | D-pad up |
| Mask on/off | M | View |
| Cycle graphics mode | F10 | — |

## Performance modes
Launch flags: `-Ultra`, `-Balanced`, `-NeoMode`, `-StreamServer`. With no flag, Macs with 8 GB or less pick MacBook Neo mode, and PCs with 32 GB or more pick Ultra. The MacBook Neo profile keeps Lumen GI and virtual shadows, the core of the look, and gets its speed from a 55% internal resolution upscaled by TSR, screen-space reflections, a shorter view distance, a 1.2 GB texture pool and a locked 30 fps.

**Honest note:** the full City Sample needs far more memory than an 8 GB MacBook Neo has, even in Neo mode. On a Neo, play through the **website** (Pixel Streaming): the server does the rendering and the Mac only decodes video, so you get Ultra quality. Natively, Neo mode suits a smaller city map (for example a cut-down part of City Sample).
