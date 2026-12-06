# 0004: Procedural, toon-shaded rooms with curved walls

- **Date:** 2026-12-06
- **Status:** Accepted

## Context
Meg wants two cozy 3D room styles (a sketchy ink-and-watercolor look and a warm cartoon-illustration
look) that never feel like "a box", while keeping the app light and avoiding IP problems.

## Decision
- Rooms are built entirely from three.js primitives (rounded boxes, cylinders, tori, spheres) in
  `src/room/`. No downloaded models.
- One shared scene (`Room.tsx`) is driven by a theme object (`themes.ts`): colours, outline weight,
  curtain pattern, window view, and which fun extras appear. A new style = a new theme entry.
- Look: `MeshToonMaterial` (banded shading) + drei `<Outlines>` for inked edges. The sketch style adds
  a paper-grain overlay and softer colours; the cozy style uses bolder outlines and warmer colours.
- Shape: walls are a half-cylinder (an alcove), the floor is a round platform, corners are rounded.
- Window views and gingham are painted on a `<canvas>` at runtime.
- The room is lazy-loaded so the check-in stays fast.

## Why
Procedural art is original by construction, costs zero download, and is easy for any future model
to tweak in code. Toon shading + outlines gets close to an illustrated look without custom shaders.

## Consequences
Objects are stylised and simple. Richer furniture later can use CC0 glTF models (Kenney, Poly Pizza)
loaded with drei's `useGLTF`, as long as they're credited in the README.
