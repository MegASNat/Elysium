# SkyRoom ☁️

A calm, sky-blue space for the moment before you study. Take a three-minute check-in (name the
feeling, answer one gentle prompt, notice the shift), then step into a personal 3D room that feels
like yours.

Built for the **Girls Who Code Hackathon**, women's health and wellness track, tied to academics.

![Welcome screen](docs/screenshots/01-welcome.png)

## Status

| Part | State |
| --- | --- |
| Sky with soft, drifting blurred clouds | Done |
| Pre-study check-in (placeholder flow) | Working, saves locally |
| Session timer + check-in history | Next |
| Personal 3D room | Planned (Milestone 2) |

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
  checkin/                the ritual: CheckIn (steps), feelings.ts (all wording),
                          ReadinessScale, BreathingOrb, storage.ts (localStorage)
  hooks/                  usePrefersReducedMotion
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

All cloud art is generated in code. No third-party images. Font: Nunito (Google Fonts, OFL).
