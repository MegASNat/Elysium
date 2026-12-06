# Changelog

All notable changes, newest first. Every session (human or AI) adds an entry here.
Format: date, a short title, then bullets. Link decision records when relevant.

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
