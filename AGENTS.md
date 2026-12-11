# AGENTS.md: how to continue Elysium

Read this first, whether you are a person or an AI model picking the project up.

## 1. Get oriented (5 minutes)
1. `docs/PRD.md`: what we're building and in what order.
2. `docs/CHANGELOG.md`: the latest entry tells you where the last session stopped.
3. `docs/decisions/`: why things are the way they are. Don't undo a decision silently.
4. `npm install && npm run dev` and click through the check-in.

## 2. Where things live
- **Wording** of feelings, prompts, resets: `src/checkin/feelings.ts` (content only, safe to edit).
- **Colours, spacing, easing:** CSS variables at the top of `src/index.css`. Don't hard-code colours.
- **Clouds:** count/depth in `src/sky/SkyScene.tsx`, shape/drift in `src/sky/SoftCloud.tsx`.
- **Room shapes, materials, light:** built in Blender from code. Colours/lights in
  `blender/scripts/palettes.py`, models in `blender/scripts/build_rooms.py`; rebuild per
  `blender/README.md`. Output goes to `public/models/rooms/` (never edit those by hand).
- **Room app-side settings** (outline, glow, steam, dust): `src/room/themes.ts`; loader in `src/room/Room.tsx`.
- **Rooms in the house:** `src/house/rooms.ts` (`HOUSE_ROOMS`). Adding an entry adds a window to the house.
- **Saved data:** `src/state/store.ts` (keys `elysium.profile.v1`, `elysium.sessions.v1`); types in
  `src/state/types.ts`; progress maths in `src/state/stats.ts`; choices in `src/state/catalog.ts`.
- **Live room objects** (books, tree, companion, desk clock, window): `src/room/live/`. Their
  positions mirror the Blender layout in `src/room/live/layout.ts`.
- **Room moments** (focus, after, free) and panels: `src/room/RoomScreen.tsx`, `src/room/panels/`.
  Timer: `src/session/useSessionTimer.ts`. Music: `src/audio/ambient.ts`.
- **Demo:** add `?fast` (minutes become seconds) and `?demo` (sample data) to the URL.

## 3. Design rules (keep it calm)
- Slow, eased motion only. No bouncing, flashing, shaking or sudden sounds.
- Always respect `prefers-reduced-motion` (use `usePrefersReducedMotion`).
- Text contrast AA or better on glass cards; every control keyboard-reachable and labelled.
- Warm, non-clinical wording. No streaks, guilt or diagnosis. Not a crisis tool.
- Art must be original or CC0 and credited in README. Never copy film/game assets or likenesses.

## 4. How to work
- Small steps. One logical change per commit (see CONTRIBUTING.md for message format).
- Before committing: `npm run build` and `npm run lint` must pass.
- After a meaningful change: add a CHANGELOG entry. After a real choice between options: add a
  decision record from `docs/decisions/0000-template.md`.
- If you change the plan, update `docs/PRD.md` (and the live PRD doc linked at its top).

## 5. Next tasks (in order)
1. **Rebuild the Blender rooms** (needs Blender, e.g. Meg's Mac):
   `/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py`, then
   commit `public/models/rooms/*` and `blender/rooms/*`. This adds the Walls and Sofa meshes
   (palettes start working), empties the shelf and moves the sofa to the corner. Check that the
   books, tree and companion still line up; adjust `src/room/live/layout.ts` if not.
2. Settle where the house goes in the flow (decision 0007, item 3) once Meg answers.
3. More room styles (minimalist, modern) and more animals.
4. Safety: detect self-harm language in reflections and show crisis resources.
5. Deploy (Vercel/Netlify) and add the demo link to README.
