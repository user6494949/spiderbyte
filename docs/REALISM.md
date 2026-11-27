# How Spiderbyte gets its realism

Realism in modern games comes from a stack of systems. Here is the stack this project uses, and how to tune it.

1. **Lighting is everything: Lumen.** Real-time global illumination (bounced light) and reflections. Enabled in `Config/DefaultEngine.ini`. Light the map with one Directional Light (the sun) plus a Sky Atmosphere, Sky Light (real-time capture), Volumetric Clouds and Exponential Height Fog with volumetric fog on. For the opening sunset, set the sun to about 4° elevation with a warm colour temperature (around 3,500 K). City Sample already ships a day/night lighting rig; reuse it.
2. **Geometry density: Nanite.** Film-resolution building meshes with no visible LOD popping. City Sample is built for it.
3. **Shadows: virtual shadow maps.** Crisp, stable contact shadows from close-up to the skyline.
4. **Image reconstruction: TSR.** Renders at a lower internal resolution and reconstructs a clean 4K/Retina image. This is how consoles hit their frame rates, and it's what makes MacBook Neo mode possible.
5. **Humans: MetaHuman.** Scanned skin shading, a strand-based groom and a facial rig (`docs/DON_METAHUMAN.md`).
6. **Motion: motion matching.** Epic's Game Animation Sample chooses real motion-captured frames every tick. Natural movement matters as much as polygons.
7. **A living city: Mass AI.** City Sample's traffic and crowd systems fill the streets with thousands of cars and pedestrians.
8. **The camera is a lens.** The follow camera adds motion blur, a subtle vignette, mild chromatic fringing and fine film grain (`DonCharacter.cpp`). Keep auto-exposure on with the extended luminance range so stepping from a dark alley into sunset reads correctly.
9. **Materials.** Every surface uses physically based roughness. The byte-line material should be emissive (cyan, strength 20–40) with bloom, so it lights the scene slightly at night.
10. **Sound** (not yet in the project) matters to perceived realism as much as graphics: wind that rises with speed, layered city ambience, and the rope's tension creak. Add these via MetaSounds.

Quick wins in the editor: `r.Lumen.ScreenProbeGather.ScreenTraces 1`, Hardware Ray Tracing (PC with an RTX GPU only) for better Lumen reflections, and the **Movie Render Queue** for trailer shots.
