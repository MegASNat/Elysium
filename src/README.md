# src/: the app

One folder per screen or system. Start at `App.tsx`, which switches between check-in, house and room.

```
App.tsx        the flow: check-in -> house -> room, sky behind everything
index.css      design tokens (colours, spacing, easing) and all styles
sky/           the drifting 3D cloud sky
checkin/       the pre-study check-in (wording lives in feelings.ts)
house/         the pink cottage screen and the list of rooms (rooms.ts)
room/          the 3D room: loads the Blender-made model and adds the live touches
               (lamp tap, steam, dust motes, glow); themes.ts holds per-style app settings
hooks/         shared React hooks (reduced motion)
```

The room's shapes, materials and light are not in here. They are built in Blender:
see `blender/README.md`.
