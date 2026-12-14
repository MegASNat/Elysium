# 0010: Warm vintage look, timer Cancel and the settings gear

- **Date:** 2026-12-14
- **Status:** Accepted (Meg's notes of 2026-12-14).

## Context
Meg wanted the whole interface to feel "vintage", "doodling", cute but warm and comfortable,
including the typography; a cuter brave-starts banner; a settings button in the top-right corner;
a way to cancel a started timer and readjust it without leaving the room; and fuller trees.

## Decisions
1. **One override block, not a rewrite.** The v5 look lives at the end of `src/index.css` as tokens
   (`--paper`, `--ink`, `--accent` terracotta, `--sage`, `--doodle` uneven radii, offset ink shadow)
   plus restyles of the shared classes (`.card`, `.btn`, `.chip`, `.pick`, `.timer`...). Removing
   that block brings back the v4 glass look, so the risk to working screens is low.
2. **Type:** Fraunces for titles (soft, old-style), Lora for reading text, Caveat for handwritten
   labels and the 3D plaque. Canvas text waits for the web fonts (`useFontsReady`).
3. **Cancel** only shows while focusing. It returns to "Set your time", keeps the room and the
   minutes already focused, and does not count a block or a book.
4. **Settings gear** in the top-right corner in both free and focus mode. In focus it opens on the
   left so the timer stays visible.
5. **Trees:** denser foliage per tip and a high minimum leaf count; growth now fills in, rather than
   starting sparse.

## Consequences
New screens should use the shared classes so they inherit the look automatically.
