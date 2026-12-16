# 0013: Gifts open by days of coming back, not tree stages

- **Date:** 2026-12-16
- **Status:** Accepted (Meg's request). Changes the unlock rule in decision 0012.

## Context
Meg wanted rewards to keep growing the more someone returns, measured as a simple day counter
(about 3 days a week), not as the tree's 6 stages. She also wanted firefly colour as a setting.

## Decision
- `returnDaysThisWeek` and `returnWeeks` in `src/state/stats.ts`: distinct days with a check-in per
  Monday-based week; each week with 3+ days opens the next item of `REWARDS`, in order.
- The tree still grows by brave starts (unchanged); gifts and tree are now separate.
- `fireflyColor` is a Room setting, open from the start.

## Consequences
- New gifts can simply be appended to `REWARDS`; they open in order as weeks are earned.
