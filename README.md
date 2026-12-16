# Elysium ☁️ where brave starts bloom

**A three-minute check-in before you study, then a cozy 3D room that grows every time you start
anyway.**

**Live demo:** https://elysium-space.vercel.app · works in any modern browser, laptop or phone, no
install. Add `?demo&fast` to the address to load three weeks of sample progress and turn minutes
into seconds.

![Elysium logo](docs/brand/elysium-logo-3x2.png)

| Welcome | The house |
| --- | --- |
| ![Create your space](docs/screenshots/01-welcome.jpg) | ![Pick the Cabin or the Parisian apartment](docs/screenshots/03-house.jpg) |

| The Cabin | The Parisian apartment at night |
| --- | --- |
| ![The Cabin with fairy lights](docs/screenshots/04-room-cabin.jpg) | ![The Parisian apartment desk at night](docs/screenshots/05-room-parisian.jpg) |

| Gifts for coming back | Proof you showed up |
| --- | --- |
| ![Decorate panel and Room settings](docs/screenshots/07-decorate-settings.jpg) | ![The bookshelf with one book per brave start](docs/screenshots/09-bookshelf.jpg) |

## Problem

The hardest part of studying is often the minute before it starts. Worry, overwhelm and tiredness
turn into avoidance, and most study apps skip that moment: they start a timer and ignore how you
are arriving. The numbers are large:

- **55%** of 15-year-olds across OECD countries feel very anxious before a test *even when well
  prepared*; for girls it is **64%**, against 47% of boys ([OECD, PISA 2015 Results Vol. III][pisa]).
- **53%** of US high school girls report persistent sadness or hopelessness (40% of all students)
  ([CDC, YRBS 2023][yrbs]).
- **32%** of US college students report moderate to severe anxiety and **37%** moderate to severe
  depression ([Healthy Minds Study 2024-2025][hms]).

**Where the idea came from.** Elysium began with one question: *what if the place you study in
could notice how you feel before you begin?* Rooms shape how we work, and
how we feel shapes the room we see. Elysium puts those two together: a short, honest check-in, then a
warm room of your own that remembers every time you were brave.

## Solution

1. **Check in (about 3 minutes).** Name how you're arriving (anxious, overwhelmed, tired, unsure,
   okay or ready), rate readiness 1 to 5, answer one gentle prompt matched to that feeling, breathe
   with a slow orb, and rate again.
2. **Step inside.** Tap the house and pick a home: a honey-pine **Cabin** by a lake or a
   **Parisian apartment** above a cobbled street. The camera walks you to your desk.
3. **Focus.** Set any length, press Start, and the room goes quiet around a desk clock.
4. **See the proof.** Starting after a hard feeling is a **brave start**: it adds a book you name to
   your shelf. Your tree grows with the weeks you show up, and gifts open when you come back.

Nothing is ever taken away. There are no streaks to break: a missed day only pauses the tree.

## Key features

- **Matched check-in:** 6 feelings, 12 rotating prompts, a breathing reset, before and after readiness.
- **Two hand-built 3D homes:** the Cabin and the Parisian apartment, modelled and light-baked in
  Blender, with a 3D world outside every window (meadow and lake, or a Paris street).
- **Focus timer:** any length, pause, finish or cancel, in the same room.
- **Brave-start bookshelf:** one named book per brave start; the count never resets.
- **A tree that never wilts:** starts as an empty pot and grows with weekly brave starts.
- **Gifts for coming back:** each week you check in on 3 or more days, a new gift opens in
  **Decorate** (notebooks, a pencil cup, a globe, a cushion, a mug, a star lantern) and the library
  keeps growing.
- **A little magic:** fairy lights, candle lanterns, drifting fireflies (gold, rose, mint or
  lilac), a lamp you can tap, and the real time of day and chosen weather outside the window.
- **Journal:** brave starts, this week, and "you felt better afterward X of Y times".
- **Private by design:** no server. Everything stays in your browser and can be cleared in Settings.

## Target users

High school and university students, especially girls and young women, who feel anxious,
overwhelmed or stuck right before studying and want a calm, encouraging place to begin.

## Technologies used

| Area | Tools |
| --- | --- |
| Front end | React 19, TypeScript, Vite |
| 3D | three.js through @react-three/fiber and drei; postprocessing (bloom, vignette) |
| 3D content | Blender 5.2 with its Python API (`bpy`): modelling, procedural PBR materials, Cycles light baking, glTF export with Draco compression |
| Motion and type | Motion (UI animation), Quicksand and Nunito (Google Fonts) |
| Data | Browser `localStorage`; the local login stores only a SHA-256 hash (Web Crypto API) |
| Hosting and code | Vercel (deploys from `main`), GitHub, oxlint |
| Process | PRD and decision records in `docs/`, AI pair-programming with Claude Code, Playwright screenshots for design review |

## How it's built

- **Rooms made from code in Blender.** `blender/scripts/build_rooms.py` builds each house headlessly:
  walls, furniture, procedural wood, parquet, stone and fabric, a sun and warm lamps. Cycles then
  bakes global illumination into textures twice (lamp on and off) and exports a compressed GLB. The
  browser shows the bake with almost no lighting cost, so it stays smooth on phones. Details:
  [blender/README.md](blender/README.md).
- **Live objects on top of the bake.** Books, the tree, the clock, gifts, fireflies and the window
  view are three.js objects placed to match the Blender layout (`src/room/live/`).
- **Recolouring without rebaking.** A shader keeps each texel's baked brightness and swaps the hue,
  so room colours work in every house.
- **Return loop.** Progress maths lives in `src/state/stats.ts` (brave starts, tree stage, days per
  week, gifts).

## Run it locally

Needs Node 20 or newer.

```bash
npm install
npm run dev      # open the URL it prints, usually http://localhost:5173
npm run build    # type-check + production build into dist/
npm run lint     # oxlint
```

## Project map

```
src/
  auth/        local login        checkin/   the check-in ritual and all its wording
  house/       the house screen   room/      the 3D room, live objects (live/) and panels (panels/)
  session/     the focus timer    state/     saved data, progress maths, gift catalog
  sky/         the blurred sky    index.css  design tokens and styles
blender/       3D source: build scripts, editable .blend scenes, preview renders
public/models/ exported, light-baked room models (.glb)
docs/          PRD, decision records, changelog, screenshots, brand
```

More: [PRD](docs/PRD.md) · [decisions](docs/decisions/) · [changelog](docs/CHANGELOG.md) ·
[continuing the work](AGENTS.md)

## Research behind the design

| Design choice | Evidence |
| --- | --- |
| Write the worry down before starting | Ten minutes of writing about test worries before an exam raised anxious students' scores (B- to B+ in a classroom study) ([Ramirez & Beilock 2011, *Science*][rb]) |
| Breathing reset with a longer exhale | Five minutes a day of exhale-focused breathing improved mood and lowered anxiety in a month-long trial ([Balban et al. 2023, *Cell Reports Medicine*][balban]) |
| Never punish a missed day | Students who forgave themselves for procrastinating procrastinated less before the next exam ([Wohl, Pychyl & Bennett 2010][wohl]); missing one day did not derail habit formation ([Lally et al. 2010, UCL][lally]) |
| Procrastination is about feelings | Avoidance is a way to escape negative emotions, not laziness ([Sirois, in *Scientific American*][sa]) |
| The room matters | Classroom design (light, air, colour, a sense of ownership) explained up to 16% of a year's learning progress across 153 classrooms ([Barrett et al. 2015][barrett]) |

## Credits

Idea, product design, art direction and reference photos: Meg. All clouds are drawn in code; the
rooms are modelled, textured and lit by our own Blender script. No third-party images or models.
Draco decoder from three.js (Apache-2.0). Fonts: Quicksand and Nunito (Google Fonts, OFL).
Elysium is a wellness tool, not medical care or a crisis service.

[pisa]: https://www.ibe.edu.pl/images/download/PISA-2015-Results-Students-Well-being-Volume-III-Overview.pdf
[yrbs]: https://www.cdc.gov/yrbs/results/2023-yrbs-results.html
[hms]: https://healthpolicy.ucla.edu/our-work/publications/healthy-minds-study-2024-2025-data-report
[rb]: https://pubmed.ncbi.nlm.nih.gov/21233387/
[balban]: https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/
[wohl]: https://doi.org/10.1016/j.paid.2010.01.029
[lally]: https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit
[sa]: https://www.scientificamerican.com/article/sloth-to-stop-procrastinating-focus-on-emotions/
[barrett]: https://salford-repository.worktribe.com/output/1418209/the-impact-of-classroom-design-on-pupils-learning-final-results-of-a-holistic-multi-level-analysis
