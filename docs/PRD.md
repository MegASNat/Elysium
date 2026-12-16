# Elysium PRD v0.1

_As of 2026-12-16 (v9) · Owner: Meg · Live, editable copy: https://claude.ai/artifact/L8pv3MWs6FDYZfdiQT6rfL_

> This file is the repo's copy of the PRD. If the live doc and this file disagree, update this file
> and note the change in `docs/CHANGELOG.md`.

Elysium is a calm web space where a student spends three minutes checking in with how they feel
before studying, then steps into a personal 3D room they make their own. Version 1 builds the
check-in first and the room second. It sits where wellbeing meets studying.

## Overview

**Problem.** Exam anxiety, overwhelm, burnout and avoidance often hit right at the moment a student
sits down to study. Most study apps start the timer and skip how the person is actually arriving.
Mood apps notice feelings but are not tied to studying.

**Who it's for.** High school and university students, with a focus on girls and young women, who
feel stressed or stuck before study sessions.

**Pitch.** Name the feeling, get one gentle prompt that fits it, notice the shift, then study from a
calmer place inside a room that feels like yours.

**Why it's different.** Prior research found no product that combines a personalizable room with a
pre-study mood ritual. Cozy study rooms exist without mood support, and mood-to-practice apps exist
with a fixed space. The ritual is the core value; the room is the reason to come back.

## Goals and success measures

The v1 goal is a first visit where a student completes the check-in in about 3 minutes and sees their
readiness score go up.

**Goals**
- A student finishes the check-in in 3 minutes or less.
- The space feels calm on first sight: soft sky, slow motion, no clutter.
- A first 3D room the student can enter and change in at least 3 ways.
- Works in a laptop browser and on a phone, with no account needed.

**Non-goals for v1**
- Accounts, sync between devices, or social features.
- Clinical diagnosis or therapy. Elysium is a wellness tool, not medical care.
- A big furniture catalogue, sound design system, or AI chat.

| Measure | Target |
| --- | --- |
| Readiness after minus readiness before | +1 point on average (1 to 5 scale) |
| Check-in completion rate | 80% of people who start it |
| Time to finish check-in | 3 minutes or less |
| Testers who say it felt calming | 4 of 5 |

## Milestone 1: the pre-study check-in

A five-screen ritual of about 3 minutes. A working placeholder is in `src/checkin/`.

1. **Welcome.** "Take a breath before you study." One button: Begin check-in.
2. **Name the feeling and rate readiness.** Six feelings: anxious about a test, overwhelmed, drained
   or burnt out, avoiding it, distracted or scattered, calm and ready. Then readiness 1 to 5.
3. **Matched prompt and reset.** Acknowledgement, one reflection question matched to the feeling,
   optional short written answer, and a small reset with a breathing orb (in 4, out 6).
4. **Re-rate.** "And now?" Same 1 to 5 scale.
5. **Close.** A kind message based on the change, then Enter my room, or Check in again.

**Requirements**
- Every step works by keyboard and screen reader, with large tap targets.
- The written answer is optional.
- Each check-in (time, feeling, before, after, reflection) is saved in the browser only.
- Prompt wording lives in one content file (`src/checkin/feelings.ts`).
- Tone is warm and non-clinical. No streaks, scores or guilt.

**Later in Milestone 1:** a session timer after the check-in (25 minutes default) and a history view
of readiness before and after over time.

## Milestone 2: the personal 3D room

One cozy, low-poly room with about 8 objects, entered from the check-in.

- A window that shows the same blurred cloud sky outside.
- Objects: desk, chair, bed or beanbag, bookshelf, lamp, plant, rug, one instrument (a guitar you can
  strum by clicking).
- Gentle camera: orbit and zoom within limits. No first-person walking (motion sickness).
- Personalize in at least 3 ways: wall colour, lamp warmth, swap or move a few objects.
- Choices saved in the browser.

**After v1:** calm background sound with a clear mute, a small furniture gallery, mood-tinted
lighting. **Assets:** CC0 low-poly models (Kenney, Poly Pizza), credited in the repo.

## The house: choosing a room

After the check-in, the student arrives at their house: a small house on a soft pink, cloudy sky,
like walking up to a front door before picking which room to go into.

- **The house screen.** Soft pink gradient with the same blurred, drifting clouds, tinted pink. In
  the middle, a tiny house with a triangle roof, a door and one window per room.
- **Opening it.** Clicking the house (or its door) opens the door and shows the rooms as cards.
  v1 has one room, plus a greyed-out "Add a room" card for later.
- **A house that grows.** Each room stands for a part of the student (study, calm-down, creative…).
  New rooms unlock over time (e.g. after a number of check-ins) and the house widens with one more
  window per room.
- **Room styles.** The first room can be shown in one of two styles; the student picks one and can
  switch any time. The choice is saved in the browser.

## Room styles v1

Both rooms are real 3D scenes the student can turn and zoom gently. Neither looks like a box: walls
curve around the room like an alcove, the floor is a round platform, and corners are rounded.

| Style | Look and feel | Key objects | Fun detail |
| --- | --- | --- | --- |
| Ink and Watercolor | Soft paper tones, teal curtains, fine ink outlines, paper grain | Writing desk under a tall window to green hills and a lake, chair, stacked books, ink bottle, papers, bookshelf, lamp, plant | Dust drifting in sunlight; click the lamp |
| Cozy Cocoa | Warm cartoon illustration, bold outlines, sage walls, red/cream checked curtains | Desk with mugs of cocoa, cookie plate, jar, bookshelf, armchair, rug, plant | Mug steam, snow at a pink winter sunset, fairy lights |

The reference images set the art style and mood only. No characters from them, or from any film,
comic or game, appear in Elysium. All objects are modelled in Blender from code, so every shape,
material and texture is original ([0006](decisions/0006-blender-baked-rooms.md)).

**Look and feel (v1.1).** The house on the pink screen is a watercolor cottage: tiled terracotta
roof with a dormer and chimney, cream walls, blue door and shutters, ivy and flower pots. The rooms use
what cozy interior games do well: daylight pouring through the window with soft shadows, ambient
occlusion where objects meet, a gentle glow on lamps and fairy lights, real-looking wood, floorboards
and wallpaper, and a camera that glides in when you enter.

**Later styles:** minimalist and modern, plus more objects and personal touches.

## Blender pipeline (v1.2)

The rooms are made in Blender and shown in the app as compressed 3D models.
- A Python script (`blender/scripts/build_rooms.py`) builds each style headlessly: bevelled
  furniture, curved walls with a real window, folded curtains, procedural PBR materials, and Cycles
  lighting (sun through the window, warm floor lamp, fairy lights).
- Light, soft shadows and bounce light are baked into textures twice (lamp on and off), so the room
  looks rendered but draws almost for free, even on phones. Tapping the lamp fades between the two.
- Output: an editable `.blend` per style in `blender/rooms/` and a Draco-compressed `.glb` in
  `public/models/rooms/`. Colours and lights live in `blender/scripts/palettes.py`.
- New styles and objects are added in the script, then rebuilt. Hand-made Blender assets can join
  later as long as they are original or CC0 and credited.

## Design direction

The feeling is stepping into a quiet sky: sky-blue light, soft white clouds drifting slowly, nothing
that demands attention.

**Sky and clouds.** Gradient from sky blue to near-white, faint sun glow. Clouds are many soft round
puffs drawn in code and blurred, so no hard outlines. A dreamy, childhood-wallpaper mood, entirely
original: no shapes, outlines or style copied from any film. Three depths; far clouds move slower.

| Token | Hex | Use |
| --- | --- | --- |
| Sky top | #7cc1f2 | Top of the sky gradient |
| Sky middle | #a9dafa | Middle of the sky |
| Sky low | #dcf0ff | Lower sky |
| Horizon | #f4faff | Bottom glow |
| Ink | #1f3a56 | Main text |
| Ink soft | #4a6783 | Secondary text |
| Accent | #3f8fd6 | Buttons, focus, selected |

**Type and surfaces.** Nunito. Frosted-glass cards, large rounded corners, soft shadows.
**Motion.** Slow and eased; nothing bounces or flashes.
**Accessibility.** WCAG AA text contrast, reduced-motion support, visible focus, labelled controls.

## Version 2: the brave-start loop (built 2026-12-11)

Source of truth for features: the "Elysium feature list" doc (https://claude.ai/artifact/K4RvQiyXN484HkGZz78mYP).
Design rules: choose before or after a session, never during. Never punish. The room is proof, not decoration.

**The loop**
1. **First visit = setup** (no account): room colour (5 palettes), tree (olive, lemon, blossom, with
   "Your tree grows each week you show up for yourself. If you take a break, it simply waits for you."),
   companion (cat, dog, bunny). Defaults: cloudy window, 25-minute blocks. No music (removed 2026-12-12).
2. **Check-in**: six feelings (anxious, overwhelmed, tired, unsure, okay, ready), readiness 1–5, a
   matched prompt (12 in total, rotating), and a note from past you on anxious or unsure days.
   Exam within 7 days shows a gentle banner. Button: **"I'll start anyway."**
3. **Doorway**: the pink-sky house (in v3 she taps it and picks a house from a list).
4. **Focus**: camera locked on desk and window. Only the desk clock can be tapped (pause,
   finish). Clock ring shows time left. First block is 10 minutes after anxious or overwhelmed.
   Companion sleeps; at break it wakes and stretches, "Time to stretch with me." shows once
   (can be muted), and the room light warms to sunset. After the break: keep going or finish.
5. **After**: rate again on the same 1–5 scale, name the book (brave starts only), optional note to future you.
6. **Free room**: look around, tap the lamp, open Journal or Settings, or check in again.

**Proof in the room**
- A start after anxious, overwhelmed or unsure is a **brave start** and adds a book to the shelf,
  with its name (or date and feeling) on the spine. Calm starts add none.
- "N brave starts" plaque on the shelf. The count never resets.
- The tree starts as a seed: stage 0 is only its pot with soil. It grows one stage (of 6) for each week
  with 3 or more brave starts. No streaks: a missed day or week only pauses it. It never wilts or resets.
  This is said at the first check-in, in Settings, and on a card when she taps the tree (2026-12-15).
- Journal: brave starts, this week, tree stage, payoff ("you felt better afterward X out of Y
  times"), notes from past you, and the book list.
- The window shows the real time of day (morning, day, sunset, night) and the chosen weather.

**Settings** (outside sessions only): colour, style, tree, companion, weather, block length,
mute encouragement, exam dates, load sample data, clear all data. Private by default: all data stays
in this browser, and the app says so.

**Decisions made while building** (see `docs/decisions/0007-brave-start-loop.md`)
- No accounts, so the first visit is the setup.
- No music: Meg removed it on 2026-12-12 because it would distract students. The room stays silent.
- Palettes recolour the walls and sofa of either style in the shader, keeping the baked light.
- `?fast` turns minutes into seconds and `?demo` seeds three weeks of sample data, for demos.
- House placement: Meg chose "house as the doorway" (2026-12-12), then changed it in v3: she taps the house.

## Version 3: the Cabin (Meg's notes, 2026-12-13)

Decision record: `docs/decisions/0008-cabin-and-accounts.md`.

**Getting in**
- First visit: create a username and a password (confirm it). Later visits: "Welcome back" and the
  password. Data stays on this device; real cloud accounts would need a backend later.
- Start screen: only the **Begin check-in** button (no "Visit my room" or "My journal" links).

**The house**
- After the check-in the house does **not** open by itself. She taps it.
- Below the house: a list of houses by **name only**, no colours. For now: Cabin, and Parisian
  apartment (coming soon, from her wood-panelled Paris room photo).
- Entering a house first shows the **whole house zoomed out**; she can drag and zoom around it, then
  the camera walks in to the desk.

**The Cabin (base design for every house)**
- From her photos: a honey-pine wooden cabin with a light grey metal roof in a meadow with
  wildflowers by a lake and hills, and a cutaway with board walls, exposed rafters and a stone chimney.
- It has a roof. The front is open like a dollhouse so we can see in.
- **No backstage** (her theatre rule): the world goes on all around the cabin, the window looks onto
  real scenery, and the camera can't go behind the house or under the ground.
- Built in Blender with care for detail: boards, trim, rafters, stone, baked light with the lamp on and off.

**The room**
- Same basic furniture. The **bookshelf is bigger** (1.35×). The curtains stay as they are (she likes them).
- Lamp stays, without the "Lamp on/off" button: a small **"Try me"** note floats by it until tapped.
- **"Back to my desk"** stays. Just below it, a **live countdown timer** with **Pause** and **Finish**,
  replacing the old bottom "Focusing · Pause · Finish session" panel.
- **Better clouds** outside: soft, lit cumulus on sunny days, moonlit clouds and stars at night.

## Version 4 (Meg's notes, 2026-12-14)

Decision record: `docs/decisions/0009-timer-shelf-trees-paris.md`.

**Timer**
- Entering the house does **not** start the clock. She sets her own time (quick picks 10, 25, 45,
  60, − / +, or type any number of minutes) and presses **Start**. After an anxious or overwhelmed
  check-in it suggests 10 minutes. Pause, Finish, and Skip break while it runs.

**Bookshelf**
- Tap the bookshelf and it comes to the middle of the screen. Tap a book to take it out: its name,
  the day, how she felt, ready before and after, and her note. She can rename it, then put it back.

**Quality**
- No flickering walls or stray light on the roof: every overlapping surface removed in Blender.
- Trees look like her photos: the red maple, the leafy schefflera and the blossom bonsai.

**From the feature list**
- Everything on it is built except the companion animal, which Meg dropped. The remaining item,
  "more room styles", becomes the **Parisian apartment**: oak-panelled walls, herringbone parquet,
  a tall French window over a Paris street, built on the Cabin's floor plan, with the street, its
  buildings and trees drawn live so there's no backstage.

## Version 5 (Meg's notes, 2026-12-14, evening)
- **Tree choice** stays where it was: the second step of the first setup, changeable in Settings.
- **Settings button** is a gear in the top-right corner (free and focus mode).
- **Cancel** on a running timer returns to "Set your time" inside the same room.
- **Look and feel:** warm vintage and hand-doodled, cute but comfortable. Cream paper, ink outlines,
  terracotta and sage, Fraunces / Lora / Caveat type. Decision 0010.
- **Brave-starts banner:** a hand-lettered ribbon with doodled stars over the bookshelf.
- **Trees:** fuller, complete crowns from the first week.

## Version 6: Golden Hour Haze (Meg's pick, 2026-12-14)
- Replaces the vintage look of version 5. One blurred peach, rose and lilac sky behind every
  screen, frosted warm-glass cards, Quicksand and Nunito. The 3D room gets a faint blush haze and
  a blush horizon so it feels like the same world. Mockups: https://claude.ai/artifact/SgeRaRDeeiLwS4jEgqniuh
- Kept: settings gear, timer Cancel, fuller trees. Decision 0011.

## Version 7: warm and a little magical (Meg's notes, 2026-12-14, evening)
- Both houses feel warmer and cozier: golden baked light, a brighter amber floor lamp, warm fairy
  lights looping along the walls (and under the Cabin's roof peak), and two candle lanterns on
  the floor. Turning the lamp off dims them too.
- Drifting golden fireflies float through the room and around the desk (still with reduced motion).

## Version 8: change house + gifts for coming back (Meg's notes, 2026-12-15)
- **Change house.** A button to the right of "Back to my desk" (and in the free-look bar) returns to the
  house list so she can switch, e.g. from the Cabin to the Parisian apartment. Hidden while a timer runs.
- **Upgrade your space, first version.** Coming back is rewarded, never streak-punished. The tree is the
  proof of coming back: every stage (a week with 3 brave starts, so about every 1 to 2 weeks of showing
  up; stage 4 is roughly a month) opens a gift from the library, chosen in a **Decorate** panel.
  - Stage 1: stack of notebooks, pencil cup (school supplies first)
  - Stage 2: firefly colours (gold, rose, mint, lilac)
  - Stage 3: desk globe · Stage 4: floor cushion · Stage 5: warm mug · Stage 6: star lantern
  - She chooses what to place; gifts never lock again. A dot marks a new gift; the tree card names the next one.
- **Planned next gifts:** curtain colours and fairy-light colours (need recolour groups in the Blender
  bake), more school supplies (planner, washi tape, desk lamp shade), and gifts at 2 weeks / 1 month of
  return milestones if Meg wants rewards that aren't tied to the tree.

## Version 9: gifts by coming back (Meg's notes, 2026-12-16)
- Gifts no longer follow tree stages. A counter tracks the days she comes back each week; every week
  with 3 or more days opens the next gift, and the library keeps growing as she keeps returning.
- Locked gifts read "Unlocks when you come back 3 days this week" / "Unlocks as you keep coming back".
- Firefly colour lives in Room settings (always open), not in Decorate.
- Kept as a list for now; picture squares of each gift are a possible later step.

## Tech stack

React + TypeScript, built with Vite; three.js via react-three-fiber (+ drei) for 3D; Motion for UI
animation; localStorage for data; static hosting (Vercel, Netlify or GitHub Pages).
Full reasoning: `docs/decisions/0001-tech-stack.md`.

## Privacy, safety and next steps

**Privacy.** No accounts or server. All data stays in this browser; Settings has "Clear all my data".
**Safety.** Not a crisis tool. A later version should detect self-harm language in reflections and
show crisis resources (e.g. 988 in the US). No diagnosis, no shaming.

**Open questions**
- One room style first, or two looks (day, evening)?

**Next steps**
- [x] Starter repo: sky, clouds and placeholder check-in
- [x] Session timer and check-in history view (v2: focus mode and journal)
- [x] First 3D room with personalization (v2: colour, tree, companion, weather)
- [x] Connect check-in to the room with a calm transition (v2: house doorway)
- [ ] Deploy a demo link and test with 5 students
