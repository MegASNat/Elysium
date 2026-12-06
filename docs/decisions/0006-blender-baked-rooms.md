# 0006: Rooms built in Blender from code, with baked lighting

- **Date:** 2026-12-06
- **Status:** Accepted (supersedes the modelling part of [0004](0004-procedural-rooms.md) and the live
  lighting of [0005](0005-room-lighting-and-post-effects.md))

## Context
Meg wants the rooms made in Blender and to use what Blender does well, with a tidy project layout.
Credits are limited, so the pipeline must be repeatable without long hand-editing sessions.

## Options
1. Model by hand in Blender and commit only the `.blend` and `.glb`.
2. Build the scenes with a Blender Python script, keep the procedural three.js lighting.
3. Build with a script and bake Cycles lighting into textures. **Chosen.**

## Decision
- `blender/scripts/build_rooms.py` builds each style headlessly from `palettes.py`, saves an
  editable `.blend`, joins meshes into Shell / Props / Lamp, unwraps them, bakes Cycles light
  (direct, bounce, emission) twice (lamp on and off), and exports a Draco-compressed GLB.
- The app shows the bake unlit (`MeshBasicMaterial`) and cross-fades to the lamp-off bake when the
  lamp is tapped. Bloom and vignette stay live; AO and tone mapping now come from the bake (AgX).
- The Ink & Watercolor style keeps an ink outline (drei `Outlines`) and paper grain on top.

## Why
A script makes the rooms reproducible and reviewable in git, and any future model or person can
restyle them by editing a palette. Baked global illumination looks far richer than live lights and
costs almost nothing per frame, which matters on phones.

## Consequences
- Rebuilding takes minutes in Blender; the app never needs Blender to run.
- Lighting is static apart from the lamp toggle. A new light state means another bake.
- Hand edits to `.blend` files are overwritten on rebuild unless moved into the script.
