# 0005: Room lighting and post effects

- **Date:** 2026-12-06
- **Status:** Accepted

## Context
Meg wanted the rooms to feel more polished and closer to realistic, like cozy video games.

## Decision
- Lights: hemisphere fill, a spotlight shining in through the window (main shadow caster), a soft
  front directional key; floor lamp point light. Soft PCF shadows.
- `@react-three/postprocessing`: N8AO (ambient occlusion, half resolution), Bloom (threshold ~0.95 so
  only lamps/fairy lights glow), Vignette, ACES filmic ToneMapping. Canvas is `flat` so tone mapping
  happens once, at the end of the effect stack.
- Canvas-painted textures (wood grain, planks, plaster, wallpaper) instead of image files.
- Cozy Cocoa uses `MeshStandardMaterial` (smooth light); Ink & Watercolor keeps toon shading.
- Only one WebGL scene renders at a time (the sky is unmounted inside the room).

## Why
These are the cheapest steps with the biggest jump in "feels real": light direction, contact shadows,
glow, and surface texture. All of it stays procedural and original.

## Consequences
The room chunk is ~140 kB gzipped (lazy-loaded). On very weak devices, drop N8AO or shadows first.
