# 0002: Original, code-drawn blurred clouds

- **Date:** 2026-12-06
- **Status:** Accepted

## Context
Meg wanted the dreamy feel of a childhood cloud wallpaper (she mentioned the Toy Story bedroom) but
without any IP risk.

## Decision
Clouds are generated at runtime: a radial-gradient "puff" texture is drawn on a canvas
(`src/sky/cloudTexture.ts`), and each cloud is 7 to 10 overlapping puffs placed by a seeded random
layout (`src/sky/SoftCloud.tsx`). The whole cloud layer gets a CSS blur. No image files, no traced
shapes, no copied art.

## Why
Soft, undefined edges read as "calm sky" rather than any specific artwork. Generating in code also
means zero asset downloads and easy tuning (count, speed, opacity, blur).

## Consequences
Clouds are sprites (always face the camera). Good for a background; if the room ever needs clouds you
can fly through, switch to drei's volumetric `<Clouds>` with a locally hosted texture.
