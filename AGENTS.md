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
- **Houses:** `src/house/rooms.ts` (`HOUSES`, names only). The Cabin is the base design; a house with
  `style: null` shows as "coming soon".
- **Outdoors around the Cabin** (sky, clouds, meadow, lake, trees, rain/snow): `src/room/live/Outdoors.tsx`;
  the Paris street around the Parisian apartment: `src/room/live/City.tsx`.
- **Timer** (set your time, Start, pause, finish): `src/session/useSessionTimer.ts`, `src/room/panels/TimerCard.tsx`.
- **Bookshelf view and book card:** `shelfPose` in `layout.ts`, `src/room/panels/BookCard.tsx`.
- **Login** (local, hashed): `src/auth/Account.tsx`.
- **Saved data:** `src/state/store.ts` (keys `elysium.profile.v1`, `elysium.sessions.v1`); types in
  `src/state/types.ts`; progress maths in `src/state/stats.ts`; choices in `src/state/catalog.ts`.
- **Live room objects** (books, tree, desk clock, window): `src/room/live/`; per-style positions and
  camera poses/limits in `layout.ts` (`layoutFor`, `cameraFor`). Their
  positions mirror the Blender layout in `src/room/live/layout.ts`.
- **Room moments** (focus, after, free) and panels: `src/room/RoomScreen.tsx`, `src/room/panels/`.
  Timer: `src/session/useSessionTimer.ts`. No music (removed 2026-12-12: distracting for students).
- **Demo:** add `?fast` (minutes become seconds), `?demo` (sample data) and `?hour=18` (time of day) to the URL.

## 3. Design rules (keep it calm)
- Slow, eased motion only. No bouncing, flashing, shaking or sudden sounds.
- Always respect `prefers-reduced-motion` (use `usePrefersReducedMotion`).
- Text contrast AA or better on glass cards; every control keyboard-reachable and labelled.
- Warm, non-clinical wording. No streaks, guilt or diagnosis. Not a crisis tool.
- The look is "Golden Hour Haze": the v6 block at the end of `src/index.css` (decision 0011).
  One sky on every screen; reuse `.card`, `.btn`, `.chip`, `.pick`; canvas text uses `FONT`.
- Art must be original or CC0 and credited in README. Never copy film/game assets or likenesses.

## 4. How to work
- Commit as the GitHub identity (`git config user.email 108156986+MegASNat@users.noreply.github.com`):
  Vercel blocks production deploys of commits whose author email isn't linked to the account.
- Small steps. One logical change per commit (see CONTRIBUTING.md for message format).
- Before committing: `npm run build` and `npm run lint` must pass.
- After a meaningful change: add a CHANGELOG entry. After a real choice between options: add a
  decision record from `docs/decisions/0000-template.md`.
- If you change the plan, update `docs/PRD.md` (and the live PRD doc linked at its top).

## 5. Next tasks (in order)
1. After any change to `blender/scripts/`, rebuild on a machine with Blender:
   `/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py`, then
   commit `public/models/rooms/*` and `blender/rooms/*`, and check `src/room/live/layout.ts` still lines up.
3. More houses on the Cabin's floor plan (Parisian apartment done in v4).
3b. Real cross-device accounts (backend) if Meg wants them; the current login is device-local.
4. Safety: detect self-harm language in reflections and show crisis resources.
