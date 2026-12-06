# Elysium PRD v0.1

_As of 2026-12-06 · Owner: Meg · Live, editable copy: https://claude.ai/artifact/L8pv3MWs6FDYZfdiQT6rfL_

> This file is the repo's copy of the PRD. If the live doc and this file disagree, update this file
> and note the change in `docs/CHANGELOG.md`.

Elysium is a calm web space where a student spends three minutes checking in with how they feel
before studying, then steps into a personal 3D room they make their own. Version 1 builds the
check-in first and the room second. Built for the Girls Who Code Hackathon, women's health and
wellness track, tied to academics.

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

The v1 goal is a demo where a judge completes the check-in in about 3 minutes and sees their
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

## Tech stack

React + TypeScript, built with Vite; three.js via react-three-fiber (+ drei) for 3D; Motion for UI
animation; localStorage for data; static hosting (Vercel, Netlify or GitHub Pages).
Full reasoning: `docs/decisions/0001-tech-stack.md`.

## Privacy, safety and next steps

**Privacy.** No accounts or server in v1. Add a "clear my data" button later.
**Safety.** Not a crisis tool. A later version should detect self-harm language in reflections and
show crisis resources (e.g. 988 in the US). No diagnosis, no shaming.

**Open questions**
- Hackathon deadline and judging criteria.
- One room style first, or two looks (day, evening)?

**Next steps**
- [x] Starter repo: sky, clouds and placeholder check-in
- [ ] Session timer and check-in history view
- [ ] First 3D room with 8 objects and 3 personalization options
- [ ] Connect "Enter my room" with a calm transition through the clouds
- [ ] Deploy a demo link and test with 5 students
