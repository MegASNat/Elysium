# 0003: Local-only storage, no accounts in v1

- **Date:** 2026-12-06
- **Status:** Accepted

## Context
Check-ins contain personal feelings. A hackathon demo should not need sign-up.

## Decision
Store check-ins and room choices in `localStorage` only (key `elysium.checkins.v1`, last 100 kept).

## Why
Private by default, no backend to build or secure, works offline.

## Consequences
Data does not sync between devices and is lost if the browser storage is cleared. Add a
"clear my data" button and, if needed later, an opt-in account system.
