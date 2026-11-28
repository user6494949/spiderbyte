# Spiderbyte asset catalogue

None of this is wired into the game yet; it stays separate until you say to combine it. Everything here is an original Spiderbyte design or comes from openly licensed packs (listed under Credits). All shop names, brands and liveries are made up.

## Characters (`Characters/`)
| Asset | Files | Status |
|---|---|---|
| **Don** (about 17, the pack's curly hair trimmed to medium length) | `Don/Don.blend`, `Don/Don.json` (MPFB character file), renders | Done |
| Don: Chapter 1 homemade look (hoodie, joggers, circuit-doodle mask, cyan lenses, wrist launchers) | `Don/suits/Don_homemade.blend` | Done. Hood not modelled yet |
| Don: tech suit (charcoal, cyan seams, hexagon emblem, split visor, gloves, boots) | `Don/suits/Don_tech.blend` | Done. Armour panels could be bolder |
| Face animation: Don + Ms. Okafor, Theo, Kieran, Mum, Lina (blinks, 52 expression shapes, 22 lip-sync shapes) | `faces/*.glb` | Done. See `docs/FACE_ANIMATION.md` |
| 24 crowd characters (varied ages, builds, skin tones, recoloured outfits) | `npc/NPC_*.glb`, `npc/crowd_sheet.png` | Done. Pack has few women's outfits |

## Buildings (`assets/buildings/`)
Northside terrace row, council tower block, Mo's Mini Mart corner shop, The Rusty Anchor pub, Midtown Portland-stone office, Downtown glass tower, docks warehouse and Okafor Works (Ms. Okafor's lab).
- Each comes as `.blend`, `.glb` and a preview `.png`.
- Windows and doors are real recesses cut into the walls.
- Every surface uses an image texture (colour, roughness and bump), so they work in game engines.
- Textures are in `assets/textures/`.

## Pear Phone (`assets/pearphone/`)
- 3D model (`pearphone.glb` / `.blend`): an original design with a pear logo, a teal back, a camera bar across the top and a cracked corner.
- Six UI screens (`ui_*.png`): home, incoming call, messages, the Line FM, map, and suit/settings. Source: `assets/src/pearphone_ui.html`.

## Props (`assets/props/`), first pass
Double-decker bus (New Harbor livery), black cab, hatchback, street lamp, belisha beacon, bus shelter, bench, street bin, skip, phone box, market stall, rooftop AC unit, water tank, antenna, Glitch drone, the Warden, the Harbor Key, Don's wrist launcher and Lina's lock-up shutter.
- Each is its own `.glb`.
- **Needs a detail pass:** curved car and bus bodies, interiors, decals and wear.

## How it was made
Blender 4.5 LTS with the MPFB 2 extension. Every build script is in `assets/src/`, so any asset can be rebuilt or changed.

## Credits and licences
- **MakeHuman / MPFB:** base mesh, skins, eyes, eyebrows, eyelashes, teeth, clothes and hair01. **CC0**: no credit required, credited anyway with thanks.
- **hair03 pack (CC-BY 4.0: credit required):** Don's curly hair is "alpha7 curly" by **punkduck**. The same pack has styles by o4saken and culturalibre.
- **faceunits01 and visemes01:** by **Mika Suominen**. **CC0**.
- **Music** in the browser prototype: see `docs/AUDIO_SOURCES.md`.
