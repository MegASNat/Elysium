# 0011: Golden Hour Haze replaces the vintage look

- **Date:** 2026-12-14
- **Status:** Accepted (Meg chose B of three directions). Supersedes the look in decision 0010;
  the gear, Cancel and trees from 0010 stay.

## Context
Meg found the v5 vintage look disjointed: the blue start, the pink house screen and the warm
wooden room didn't match. She liked the earlier soft, blurry glass look for its calm. Three
directions were mocked up (Clear Morning Sky, Golden Hour Haze, Lavender Dusk):
https://claude.ai/artifact/SgeRaRDeeiLwS4jEgqniuh

## Decision
- One sky for every 2D screen: peach #f3c4a6 → rose #f4b9bd → lilac #dccaea → #fff3ea.
- Frosted warm glass cards, text #4a3340, buttons #a8553f (white text passes AA).
- Quicksand (titles, 3D labels) over Nunito (text).
- The 3D room joins in: blush haze vignette (`.room::after`) and a blush daytime horizon.
- All of it lives in the v6 block at the end of `src/index.css`; the v5 block was removed.

## Consequences
The house screen no longer has its own pink sky; `SkyScene`'s two variants now look the same.
