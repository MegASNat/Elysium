# Contributing

## Commits
Use [Conventional Commits](https://www.conventionalcommits.org/) so the history reads like a diary:

```
<type>(<optional area>): <short summary in present tense>

Why this change, and anything a future reader needs to know.
```

Types: `feat` (new feature), `fix`, `docs`, `style` (visual only), `refactor`, `chore` (tooling,
deps), `test`. Areas used so far: `sky`, `checkin`, `room`.

Examples:
- `feat(checkin): add 25-minute session timer`
- `style(sky): slow far clouds by 20%`
- `docs: record decision 0004 on room art style`

## Branches
Small solo changes can go straight to `main`. Bigger features: a branch like `feat/room-v1`, then a
pull request so the change is reviewable as a whole.

## Checklist before pushing
- [ ] `npm run build` passes
- [ ] `npm run lint` passes
- [ ] Clicked through the changed screens (and with reduced motion if motion changed)
- [ ] `docs/CHANGELOG.md` updated for anything user-visible
- [ ] Decision record added if you chose between real alternatives
