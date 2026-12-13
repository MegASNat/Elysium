# 0008: The Cabin, local accounts and no backstage

- **Date:** 2026-12-13
- **Status:** Accepted (Meg's notes of 2026-12-13). Reverses part of 0007.

## Context
Meg reviewed the live site and asked for: a login on the first visit, a simpler start screen, a house
she taps herself (not one that opens on its own), a zoomed-out view of the whole house when she
enters, one base house design called **the Cabin** (from her honey-pine cabin and cutaway photos), a
bigger bookshelf, a live timer under "Back to my desk", a "Try me" hint instead of the lamp button,
better clouds day and night, and her theatre rule: **the user must never see backstage**.

## Decisions
1. **Local accounts.** First visit: username (2+ characters) and password (6+), confirmed. The
   password is never stored, only a SHA-256 of `elysium:<username lowercased>:<password>`
   (`src/auth/Account.tsx`). Unlocking lasts for the browser tab (sessionStorage). "Forgot your
   password?" offers to erase this space and start fresh. This is a device lock, not a cloud
   account: real cross-device sign-in needs a backend (e.g. Supabase Auth) and is a later step.
2. **Start screen = "Begin check-in" only.** The "Visit my room" and "My journal" links are gone.
3. **The house waits to be tapped** (reverses 0007's "house as the doorway"). Under it is a list of
   houses by name only: Cabin, and Parisian apartment (coming soon). `HOUSES` in `src/house/rooms.ts`.
4. **The Cabin is the base design of every house.** Built in Blender (`blender/scripts/build_rooms.py`,
   style `cabin`): honey-pine board walls, exposed rafters, light grey metal roof, stone chimney and
   foundation, an open dollhouse front, a 4×3 window with no glass. Same basic furniture as before;
   the bookshelf is 1.35× bigger. Live objects follow it via `layoutFor('cabin')` in `layout.ts`.
5. **No backstage.** The cabin stands in a real 3D world (`src/room/live/Outdoors.tsx`): sky dome
   with sun or moon, stars, layered lit clouds, a meadow with wildflowers, hills, a lake and oak
   trees, plus rain or snow. It surrounds the cabin on every side, so the window shows real
   scenery, not a painted card. The camera can orbit only the front arc (±66°), never below the
   ground and at most 16 m out (`cameraFor('cabin').limits`).
6. **Whole-house view first.** Entering the Cabin glides in from the meadow to the whole house,
   holds for 1.6 seconds, then walks in to the desk. "Back to my desk" skips the pause.
7. **Timer card replaces the bottom bar.** A live countdown with Pause/Resume and Finish sits under
   "Back to my desk". The desk clock still works too.
8. **Lamp hint.** The "Lamp on/off" button is gone; "Try me" floats over the lamp until the first tap.

## Consequences
- The sketch and cocoa rooms stay in the repo (and keep their painted window) but are no longer
  offered; any house can be added by giving `HOUSES` a style that has a GLB.
- The Cabin GLB is baked on a machine with a GPU (Meg's Mac); the container only builds previews.
