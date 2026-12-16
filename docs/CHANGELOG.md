# Changelog

All notable changes, newest first. Every session (human or AI) adds an entry here.
Format: date, a short title, then bullets. Link decision records when relevant.

## 2026-12-16: README and screenshots match the live site
- README rewritten: tagline "where brave starts bloom", problem with sources, solution, key features,
  target users, technologies, how it's built, and the research behind each design choice.
- New screenshots of v9 (fairy lights, fireflies, Decorate, bookshelf, tree card); old sky-blue v2
  screenshots removed. Logo in 3:2 at `docs/brand/`.
- `blender/README.md` notes the current bake and which `.blend` files are earlier styles.

## 2026-12-15: Green ground around the Parisian apartment
- The ground of the Paris street is now grass, like the Cabin's meadow, with a cobbled street in front of
  her window, pale stone pavements in square flags and granite kerbs.
- The cobble and flag patterns fade into their average colour with distance, so the far ground no longer
  shimmers when she looks around. (`src/room/live/City.tsx`, `Streets`.)

## 2026-12-16: Gifts open by coming back, firefly colour in Settings (v9)
- No more tree stages for gifts. Every week she comes back on 3 or more days (any check-in counts),
  the next gift in the library opens, and the library keeps growing the more she returns.
- Decorate shows a "This week: 2 of 3 days" counter with golden dots. Locked gifts say
  "Unlocks when you come back 3 days this week" (or "next week") and "Unlocks as you keep coming back".
- Firefly colour (gold, rose, mint, lilac) moved to Room settings and is open from the start.
- The tree card no longer mentions gifts. Decision: `docs/decisions/0013-gifts-by-return-days.md`.

## 2026-12-15: The camera stays at the desk after a session
- In both houses, saving a finished session no longer zooms out to the whole house: the camera stays
  at the desk, free look starts from there, and Decorate is right at hand.

## 2026-12-15: Finish fix and a quicker walk-in
- After Finish the camera now stays at the desk while she rates the session (it used to zoom out to
  the whole house, which felt like nothing was happening). It steps back only after saving.
- The save button no longer looks greyed out; pressing it without a rating says "Pick how ready you
  feel now (1 to 5) first."
- Sheets sit above the 3D "Try me" label, which used to draw over the after-session card.
- The walk-in from the whole house to the desk is about twice as fast (shorter pause, quicker glide).

## 2026-12-15: A Decorate button worth coming back for
- Decorate is now a gold-to-rose glowing pill with a sparkle icon and a slow shimmer. When a gift is
  waiting it pulses gently and shows a "New gift" badge. Motion turns off with reduced motion.

## 2026-12-15: Change house + gifts for coming back (v8)
- **Change house** button to the right of "Back to my desk" (shown before the timer starts, so a running
  block is never lost) and in the free-look bar. It goes back to the house list, already open, so she
  can pick the Parisian apartment instead of the Cabin. Her check-in carries over.
- **Gifts for coming back** (first version of "upgrade your space"): each tree stage opens a gift from the
  library in a new **Decorate** panel. Stage 1: stack of notebooks and a pencil cup. Stage 2: firefly
  colours (gold, rose, mint, lilac). Stage 3: desk globe. Stage 4: floor cushion. Stage 5: warm mug.
  Stage 6: star lantern on the bookshelf. She can add or put away anything open; nothing is taken away.
- A small dot on Decorate when a new gift opens; the tree card names the next gift.
- Nothing else changed. Decision: `docs/decisions/0012-change-house-and-gifts.md`.

## 2026-12-15: The tree pauses, it never wilts
- Every house starts with the tree's empty pot (soil only). The tree appears at the first grown week
  and fills out up to stage 6.
- No streaks: a gentle note says missed days only pause the tree. It's shown on the very first
  check-in, under Tree in Settings, and on a new tree card (tap the tree or its pot, in free or focus mode).
- Same Golden Hour card styles; no break reminders.

## 2026-12-15: Warmer, cozier rooms (Blender)
- Cabin and Parisian apartment rebaked with golden-hour light: warmer sun, peach sky fill, stronger amber lamp.
- New warm extras in both houses: fairy lights in soft swags along the side walls (and under the Cabin's
  gable), plus two iron candle lanterns on the floor. They glow brightly enough for the app's bloom and go
  dark with the lamp. Nothing added on the desk.
- Removed two unused leftover materials from the build script. Overlap check: 0 pairs in both houses.

## 2026-12-14: Fixes after Meg tried v6
- Web address without "silk-ten": https://elysium-space.vercel.app (plain elysium.vercel.app is
  owned by another Vercel team). The old address still works.
- Button text was unreadable: the v6 `.btn` rule came after `.btn--ghost` / `.btn--brave` and
  painted them terracotta, so ghost buttons had terracotta text on terracotta. Each variant now
  sets its own colours after `.btn`; brave buttons are a deep rose with white text.
- The open settings gear no longer turns into a dark purple disc: selected room buttons stay
  white with a terracotta ring and icon.
- Tree tops are covered: extra leaves are laid over the upper half of each crown's outline.

## 2026-12-14: Version 6, Golden Hour Haze
- Meg didn't like the vintage look (palettes didn't match, screens felt separate). She picked
  "Golden Hour Haze" from three mockups: https://claude.ai/artifact/SgeRaRDeeiLwS4jEgqniuh
- One blurred peach, rose and lilac sky behind login, check-in AND the house screen (no more pink
  vs blue). Frosted warm-glass cards come back. Quicksand titles, Nunito text. Decision 0011.
- In the room: a faint blush haze at the edges, and the daytime sky outside melts into a blush
  horizon, so the room belongs to the same world.
- The brave-starts sign is now a warm glass pill with a little open book.
- Kept from v5: settings gear, timer Cancel, fuller trees.

## 2026-12-14: Version 5, warm vintage look, Cancel, settings gear
- New look across every screen: cream paper cards with grain, hand-inked borders, terracotta and
  sage buttons with a little offset shadow, doodled title underlines. Type is Fraunces (titles),
  Lora (body) and Caveat (handwritten labels). Decision 0010.
- The brave-starts plaque on the bookshelf is now a hand-lettered ribbon with doodled stars.
- Timer: Cancel while focusing goes back to "Set your time" in the same room, nothing logged.
- Settings is a gear in the top-right corner, and opens during focus too (as a sheet on the left).
- Trees are fuller: more leaves per branch, wider clusters, and a young tree already shows ~80% of
  its leaves (growth fills in the rest), so the crowns no longer look patchy.

## 2026-12-14: Version 4, your own timer, the bookshelf, real trees, Paris
- The timer waits for her: set any time (presets, − / +, or type it, 1–180 min), then press Start.
  Anxious starts suggest 10 minutes. Breaks can be skipped. Decision 0009.
- Tap the bookshelf: it comes to the middle of the screen; tap a book to slide it out and see its
  day, feeling, before/after and note, and rename it.
- Cabin glitches fixed in Blender: 40 overlapping surface pairs removed (flicker) and the roof deck
  no longer leaks sky light into the bake (the "roof lights").
- Trees rebuilt from Meg's photos: maple, leafy schefflera and blossom bonsai with real leaf shapes
  and shading; fuller meadow oaks.
- New house: the Parisian apartment (top floor of a Haussmann building) in a live Paris street.

## 2026-12-13: Version 3, the Cabin
- First visit: create a username and password (kept on this device only, hashed). Later visits
  sign in. Start screen shows only "Begin check-in". Decision 0008.
- The house no longer opens by itself: tap it, then pick a house from a list of names (Cabin;
  Parisian apartment coming soon).
- The Cabin is the base house: built in Blender from Meg's cabin photos (pine boards, rafters,
  metal roof, stone chimney and foundation, open front, glassless 4×3 window, bigger bookshelf).
- New outdoors around the cabin (`src/room/live/Outdoors.tsx`): sky, sun or moon, stars, softer
  lit clouds for sunny days and nights, meadow with wildflowers, hills, lake, oak trees, rain and snow.
  No backstage: the camera stays in front of the house and above the ground.
- Entering shows the whole house first, then glides to the desk.
- Live countdown timer with Pause and Finish under "Back to my desk" (replaces the bottom bar).
- "Try me" hint by the lamp replaces the "Lamp on/off" button. Unused companion code removed.

## 2026-12-12: Realistic trees and lamp switch
- Trees rebuilt from Meg's three reference photos (`src/room/live/Tree.tsx`): Leafy tree (cream pot),
  Red maple (curving trunk, star leaves, dark pebbles), Blossom bonsai (S trunk, moss, blue pot on a
  stand). Tapered branching trunks and instanced leaves; they grow bigger and fuller each stage.
  Ids olive/lemon/blossom kept so saved choices still work.
- The lamp can be switched on and off at any time: tap it, or use the "Lamp on/off" button.

## 2026-12-12: Basic room, free camera, no companion or music
- Meg's call: look around and zoom at any time (with "Back to my desk"); companion and music removed as
  distracting (break reminder text instead); floating dust specks removed.
- Basic room baked in Blender: sofa, desk, chair, rug, empty bookshelf, floor lamp, straight pleated
  curtains on a curved rod; nothing on walls or desk. Live site: https://elysium-silk-ten.vercel.app

## 2026-12-12: Rooms rebuilt, palettes working
- Both rooms rebuilt in Blender on Meg's Mac (Walls and Sofa are separate meshes, empty starter
  shelf, sofa in the corner). Room colours now recolour the walls and sofa.
- Recolour fix: brightness reference now samples triangle centres, and highlights are softened, so
  pale palettes no longer wash out to white.
- New demo flag `?hour=18` shows any time of day in the window and room light.

## 2026-12-11: The brave-start loop (all features from the feature list)
- First visit is a 3-step setup: room colour, tree, companion. Data lives in `src/state/` (one
  local store, keys `elysium.profile.v1` and `elysium.sessions.v1`); old `checkin/storage.ts` removed.
- New check-in: six feelings, readiness 1–5, 12 matched prompts, notes from past you, exam banner,
  "I'll start anyway". Anxious or overwhelmed starts get a 10-minute first block.
- The house is now the doorway: its door opens by itself and leads into the room.
- Room focus mode: camera locked on desk and window, desk clock with a time-left ring (tap for pause,
  music, finish), companion sleeps and stretches at break, light warms at break, "Time to stretch
  with me." once (mutable). After the break: keep going or finish.
- After panel: rate again, name your book, note to future you.
- Live room objects in `src/room/live/`: books per brave start with spine labels, "N brave starts"
  plaque, a tree that grows one stage per week with 3+ brave starts, companion, desk clock, and a
  window with real time of day and rain, snow, sun or clouds.
- Journal (payoff stats, notes, books) and Settings (all choices, exam dates, sample data, clear data).
- Calm procedural music (`src/audio/ambient.ts`) with mute. `?fast` and `?demo` URL flags.
- Blender script: empty starter shelf, sofa in the corner, Walls and Sofa as separate meshes so the
  app can recolour them. **Needs a rebuild in Blender** to take effect (see AGENTS.md).
  See [0007](decisions/0007-brave-start-loop.md).

## 2026-12-06: Rooms made in Blender
- New `blender/` folder: `scripts/build_rooms.py` builds both room styles headlessly in Blender 5.2
  (bevelled furniture, curved wall with a real window, folded curtains, procedural PBR materials,
  Cycles lighting) and saves editable scenes to `blender/rooms/*.blend`.
- Lighting, soft shadows and bounce light are baked into textures (lamp on and off) and exported as
  Draco-compressed GLBs in `public/models/rooms/`. Tapping the lamp fades between the two bakes.
- The app's room now loads these models (`src/room/Room.tsx`); the procedural Shell, Furniture,
  Part, textures and inkMaterial files are gone. Steam moved to `src/room/Steam.tsx`.
- Folder READMEs in `blender/`, `public/models/` and `src/`; PRD section "Blender pipeline".
  See [0006](decisions/0006-blender-baked-rooms.md).

## 2026-12-06: Cottage, scroll fix and richer rooms
- Fix: the house screen now scrolls, so the study-room card is always reachable (desktop and phone).
- The clickable house is redrawn as a watercolor cottage (tiled roof, dormer, chimney, blue door and
  shutters, ivy, flower pots), after Meg's reference image.
- Rooms polished with cozy-game techniques: window daylight with soft shadows, ambient occlusion,
  bloom on lights, vignette, ACES tone mapping, wood/plank/wallpaper textures, camera glide-in.
  See [0005](decisions/0005-room-lighting-and-post-effects.md).
- Fixed floor z-fighting, washed-out window view, and the sky rendering behind the room.

## 2026-12-06: The house and two cozy rooms
- After the check-in, "Go to my house" leads to a soft pink cloudy screen with a small house.
  Tapping it opens the door and shows the rooms (one for now, plus a locked "more rooms" card).
- Two 3D room styles for the study room: **Ink & Watercolor** and **Cozy Cocoa**
  ([0004](decisions/0004-procedural-rooms.md)). Switch styles inside the room; the choice is saved.
- The room code is lazy-loaded (separate chunk) so the check-in stays fast.
- PRD: new sections "The house: choosing a room" and "Room styles v1".

## 2026-12-06: Named Elysium
- Project renamed from the working name SkyRoom to **Elysium** across UI, docs and package name.
- localStorage key is now `elysium.checkins.v1` (no real user data existed yet).
- Repo: https://github.com/MegASNat/Elysium

## 2026-12-06: Project start (v0.1.0)
- Scaffolded Vite + React + TypeScript; added three.js, react-three-fiber, drei and motion.
- Sky: CSS gradient + 16 code-drawn, blurred clouds in 3 depth layers with parallax
  ([0002](decisions/0002-original-blurred-clouds.md)). Respects reduced motion.
- Check-in placeholder: welcome → feeling + readiness → matched prompt + breathing reset → re-rate →
  done. Saves to localStorage ([0003](decisions/0003-local-only-storage.md)).
- Docs: PRD v0.1, decision records 0001–0003, README, AGENTS.md, CONTRIBUTING.md.
