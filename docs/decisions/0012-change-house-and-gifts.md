# 0012: Change house button and gifts for coming back

- **Date:** 2026-12-15
- **Status:** Accepted (Meg's request)

## Context
Meg wanted a way back to the house list from inside a room, placed to the right of "Back to my desk",
and a first version of "upgrade your space": coming back (the tree, streak-like milestones of about two
weeks or a month) unlocks things from a library, starting with school supplies, later curtain and light colours.

## Decision
- "Change house" sits right of "Back to my desk" before the timer starts (switching remounts the room,
  which would lose a running block) and in the free-look bar. The house list opens straight away.
- Gifts are tied to the tree stage (`treeStage`), which already never goes back, so rewards stay
  guilt-free. Catalog: `REWARDS` and `FIREFLY_COLORS` in `src/state/catalog.ts`.
- Placed gifts live in `profile.decor`; the firefly colour in `profile.fireflyColor`; the "new gift"
  dot uses `profile.seenGiftStage`. Gifts are simple live meshes (`src/room/live/Decor.tsx`) on the
  CABIN layout, so they appear in both houses without a rebake.

## Consequences
- No change to the look, timer, check-in or bake. Curtain and fairy-light colours need recolour
  groups in Blender before they can join the library.
