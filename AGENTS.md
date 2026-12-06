# AGENTS.md: how to continue SkyRoom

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
- **Saved data:** `src/checkin/storage.ts` (`localStorage` key `skyroom.checkins.v1`).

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
1. Session timer screen after "Save check-in" (25 min default, pause, calm end chime off by default).
2. History view: readiness before/after over recent check-ins + "clear my data" button.
3. Milestone 2 room: add a `view` state in `App.tsx` (`'checkin' | 'room'`), a `src/room/` folder,
   a low-poly room with ~8 CC0 objects, OrbitControls with limits, the sky visible through a window.
4. Calm transition from check-in to room (camera glides up through the clouds).
5. Deploy (Vercel/Netlify) and add the demo link to README.
