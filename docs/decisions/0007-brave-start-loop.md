# 0007: The brave-start loop

- **Date:** 2026-12-11
- **Status:** Accepted (one open question: where the house sits in the flow)

## Context
Meg's feature list turns Elysium from "check in, then look at a room" into a loop: check in, start
anyway, focus, reflect, and see proof in the room. Rules: choose before or after a session, never
during; never punish; the room is proof, not decoration.

## Decisions
1. **No accounts.** The first visit is the setup (colour, tree, companion). Everything is saved in
   `localStorage` through one store (`src/state/store.ts`) and can be cleared in Settings.
2. **Brave start = starting after anxious, overwhelmed or unsure.** Only those add a book. The count
   never resets, and the tree grows one stage per week with 3 or more brave starts and never shrinks.
3. **House as the doorway.** After "I'll start anyway" the house door opens by itself and leads into
   the focus room. (Alternatives offered to Meg: keep tapping the house; start at the house.)
4. **Live objects on top of the bake.** Books, tree, companion, clock and window view are three.js
   objects lit by two simple lights (`src/room/live/`); their positions mirror the Blender layout
   in `src/room/live/layout.ts`.
5. **Recolour in the shader.** Walls and Sofa are separate meshes in the GLB. The shader keeps each
   texel's brightness relative to the mesh's average and swaps the colour, so palettes work on both
   styles without extra bakes. Older GLBs without these meshes simply show the original colours.
6. **Time of day as a tint.** The bake is daylight; morning, sunset and night apply a gentle colour
   multiply, and breaks warm it further. The window view is painted per time of day and weather.
7. **Procedural music.** Web Audio chords plus filtered noise for rain or snow. No files, no licences.
8. **Demo flags.** `?fast` (a minute lasts a second) and `?demo` (three weeks of sample sessions).

## Consequences
- The Blender script changed (empty shelf, sofa in the corner, Walls and Sofa meshes). The GLBs must
  be rebuilt on a machine with Blender; until then the app runs with the older models.
- If furniture moves in Blender, update `src/room/live/layout.ts`.
