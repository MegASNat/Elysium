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
- **Saved data:** `src/checkin/storage.ts` (`localStorage` key `elysium.checkins.v1`).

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
1. Session timer inside the room (25 min default, pause, gentle end).
2. History view: readiness before/after over recent check-ins + "clear my data" button.
3. Personalize the room: wall colour, lamp warmth, move/swap a few objects; save choices.
4. More styles (minimalist, modern) as new entries in `themes.ts`.
5. Unlock a second room after N check-ins (house grows automatically).
6. Optional: playable guitar, calm background sound with a clear mute.
7. Deploy (Vercel/Netlify) and add the demo link to README.
