# 0001: Tech stack

- **Date:** 2026-12-06
- **Status:** Accepted

## Context
SkyRoom needs a calm, smoothly animated 2D check-in now and a real-time 3D room later. It's a
solo hackathon project, so setup time and future maintainability (including handing off to other
AI models) matter.

## Decision
React 19 + TypeScript, built with Vite. three.js through @react-three/fiber, with @react-three/drei
helpers. `motion` (formerly Framer Motion) for UI transitions. localStorage for data. Static hosting.

## Why
- **Vite:** instant dev server, zero-config static build.
- **React + TS:** step-based UI maps cleanly to components; types make the code self-explaining for
  humans and models picking it up later.
- **three.js via R3F:** the standard WebGL library, written declaratively in React, so the sky and
  the room share one engine. The room window can reuse the exact sky.
- **motion:** interruptible, eased animations with very little code.
- **Rejected:** plain HTML/CSS only (no path to 3D); Unity/WebGL export (heavy load, slow iteration,
  poor text/accessibility); Babylon.js (great, but less React-native and smaller React ecosystem);
  Next.js (server features not needed for a local-only app).

## Consequences
- The JS bundle is ~1 MB before gzip because of three.js. Fine for a demo; code-split the room later.
- Everything runs client-side; adding accounts later means adding a backend (e.g. Supabase).
