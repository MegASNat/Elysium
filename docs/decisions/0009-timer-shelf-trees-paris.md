# 0009: Set-your-own timer, the bookshelf view, real trees and the Parisian apartment

- **Date:** 2026-12-14
- **Status:** Accepted (Meg's notes of 2026-12-14).

## Context
Meg asked for: a timer she sets herself that only starts when she presses Start; no glitches in the
Cabin's walls or "lights" on its roof; tapping the bookshelf to bring it to the middle of the screen so
picking a book is easy; better trees from her reference photos; and the rest of the feature list,
without the pets.

## Decisions
1. **Nothing runs until Start.** Entering the room shows "Set your time": presets (10, 25, 45, 60),
   − / +, or type any length from 1 to 180 minutes. After an anxious or overwhelmed check-in it
   suggests 10 ("Starting small helps"). Her choice becomes the next default. Breaks (5 min) can be
   skipped; after a break she sets the next round. The desk clock starts the block too.
   (`src/session/useSessionTimer.ts`, `src/room/panels/TimerCard.tsx`)
2. **Bookshelf view.** An invisible box over the shelf is tappable at any time. The camera moves in
   front of the shelf and holds still (`shelfPose` in `layout.ts`). Tapping a book slides it out and
   shows a card: its name, the day, the feeling, ready before/after, focused minutes and her note,
   with Rename and "Put it back" (`BookCard.tsx`).
3. **Glitches are geometry, fixed in Blender.** A coplanar-overlap scan of the Cabin found 40 pairs
   of faces on the same plane (roof halves, trims, siding corners, foundation, rafters, frames), and
   the roof deck sat 4 mm under the ceiling boards, so sky light leaked into the bake. Both houses
   are now checked to have zero overlaps before baking.
4. **Trees from her photos.** Leaves are real shapes folded along the midrib (seven-lobed maple,
   compound schefflera leaves, five-petal blossoms), turned out to the light, shaded darker inside.
   The meadow oaks became lumpy crowns of shaded clumps (one instanced mesh).
5. **What was left on the feature list:** "more room styles" (pets are dropped). So the second house,
   **the Parisian apartment**, is built on the Cabin's floor plan (same furniture spots, so every
   live object lines up) as the top floor of a Haussmann building, in a Paris street drawn live
   (`src/room/live/City.tsx`): no backstage, like the Cabin's meadow.

## Consequences
- The bottom bar is gone for good; all session controls live in the timer card.
- New houses should reuse the Cabin's floor plan unless there's a reason not to.
