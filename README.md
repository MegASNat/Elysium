# Elysium ☁️

A calm, sky-blue space for the moment before you study. Take a three-minute check-in (name the
feeling, answer one gentle prompt, notice the shift), then step into a personal 3D room that feels
like yours.

Built for the **Girls Who Code Hackathon**, women's health and wellness track, tied to academics.

![Welcome screen](docs/screenshots/01-welcome.png)

| House | Ink & Watercolor | Cozy Cocoa |
| --- | --- | --- |
| ![House](docs/screenshots/04-house.png) | ![Ink & Watercolor room](docs/screenshots/05-room-ink-watercolor.png) | ![Cozy Cocoa room](docs/screenshots/06-room-cozy-cocoa.png) |

Live site: https://elysium-silk-ten.vercel.app (deploys automatically from `main` on Vercel).

## Status

| Part | State |
| --- | --- |
| Sky with soft, drifting blurred clouds | Done |
| First-visit setup (colour, tree, companion) | Done |
| Check-in with matched prompts and notes from past you | Done |
| House doorway (door opens into the room) | Done |
| 3D study room in 2 styles (Ink & Watercolor, Cozy Cocoa) | Done, built and light-baked in Blender |
| Focus mode, timer, breaks, companion, after-session reflection | Done |
| Proof: books per brave start, growing tree, journal with payoff stats | Done |
| Settings, exam dates, calm music, privacy, demo data (`?fast&demo`) | Done |
| Room colours recolour the walls and sofa (Blender rebuild) | Done |

## Run it

Needs Node 20 or newer.

```bash
npm install
npm run dev      # open the URL it prints, usually http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
npm run lint     # oxlint
```

## Tech stack

React 19 + TypeScript + Vite · three.js via @react-three/fiber (+ drei) · motion for UI animation ·
localStorage. Why: [docs/decisions/0001-tech-stack.md](docs/decisions/0001-tech-stack.md).

## Project map

```
src/
  App.tsx                 app shell: sky behind, check-in in front
  index.css               design tokens (colours, radii, easing) + all styles
  sky/                    the 3D sky: SkyScene (canvas), SoftCloud, cloudTexture
  state/                  saved data (store.ts), types, stats, catalog, demo data, URL flags
  setup/                  first-visit setup: colour, tree, companion
  checkin/                the ritual: CheckIn (steps), feelings.ts (all wording), ReadinessScale
  session/                useSessionTimer (focus, break, keep going)
  audio/                  ambient.ts: calm procedural music with rain/snow
  house/                  the pink house screen: HouseScreen, HouseDrawing (SVG), rooms.ts
  room/                   the 3D room: Room (loads the Blender model, lamp tap, glow),
                          Steam, themes.ts (per-style app settings), RoomScreen (focus/after/free),
                          live/ (books, tree, companion, clock, window), panels/ (journal, settings)
  hooks/                  usePrefersReducedMotion
blender/                  3D source: scripts/ (build_rooms.py, palettes.py), rooms/*.blend,
                          renders/ (previews). See blender/README.md
public/
  models/rooms/           exported room models (.glb) and lamp-off bakes, generated
  draco/                  decoder for the compressed models
docs/
  PRD.md                  product requirements (live copy linked inside)
  decisions/              why we chose things (ADR files)
  CHANGELOG.md            what changed, newest first
  screenshots/
AGENTS.md                 how to continue the work (for people and AI models)
CONTRIBUTING.md           commit and docs conventions
```

## Docs

- Product: [docs/PRD.md](docs/PRD.md)
- Decisions: [docs/decisions/](docs/decisions/)
- Changes: [docs/CHANGELOG.md](docs/CHANGELOG.md)
- Picking up the work: [AGENTS.md](AGENTS.md)

## Credits

All cloud art is generated in code. The rooms are modelled, textured and lit in Blender by our own
script (`blender/scripts/build_rooms.py`). No third-party images or models. Draco decoder from
three.js (Apache-2.0). Font: Nunito (Google Fonts, OFL).
