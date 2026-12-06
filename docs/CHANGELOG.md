# Changelog

All notable changes, newest first. Every session (human or AI) adds an entry here.
Format: date, a short title, then bullets. Link decision records when relevant.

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
