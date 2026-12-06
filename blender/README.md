# blender/: the 3D room source

Everything 3D in Elysium starts here. The rooms are built **from code** with Blender's Python API,
so they can be rebuilt any time and every change is visible in git.

```
blender/
  scripts/
    build_rooms.py   builds each room style: models, materials, lights, bake, export
    palettes.py      colours, light strengths and extras per style  ← start here to restyle
  rooms/
    sketch.blend     the editable Ink & Watercolor scene (open it in Blender)
    cocoa.blend      the editable Cozy Cocoa scene
  renders/           preview stills from the app's camera (made with --preview)
```

The app only loads the exported results in `public/models/rooms/`.

## Rebuild the rooms

Run from the repo root (Blender 5.2 or newer; the path below is the macOS default):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py
```

Options go after `--`, for example `-- cocoa --preview --no-bake`:

| Option | What it does |
| --- | --- |
| `sketch` / `cocoa` | build only that style (default: all) |
| `--preview` | also render `renders/<style>-preview.jpg` from the app's camera |
| `--no-bake` | stop after saving the `.blend` (about a minute; good for layout work) |
| `--samples 256` | Cycles samples for the light bake (more = less grain, slower) |
| `--size 2048` | bake atlas size in pixels |

A full build with baking takes about 10 to 20 minutes per style.

## What the script uses from Blender

- **Modelling:** bmesh primitives, bevel modifiers with hardened normals, solidify, curves turned
  into tubes (rails, mug handles, fairy-light wire), a curved wall with a real window opening,
  curtains with folds gathered at a tie-back.
- **Materials (procedural PBR):** wood grain, brick-texture floor planks, plaster with bump, radial
  wall stripes and wainscot grooves, gingham, rug rings with fabric sheen, watercolour paintings,
  chocolate-chip cookies, an emissive painted window view (meadow or snowy dusk).
- **Light:** Cycles global illumination with a sun through the window (a hidden ceiling keeps the
  rest in shade), a soft area fill, a warm floor lamp and emissive fairy lights. AgX tone mapping.
- **Bake and export:** meshes are joined into Shell, Props and Lamp, unwrapped with Smart UV
  Project into shared atlases, and Cycles bakes light, soft shadows, bounce light and contact
  shadows into textures twice (lamp on and lamp off). The GLB is Draco-compressed.

## Change something

- **Colours or light:** edit `scripts/palettes.py`, rebuild.
- **Move or add furniture:** edit `build_props()` in `build_rooms.py`. Positions use the app's
  coordinates through `T(x, y, z)` (y is up, the camera looks toward -z).
- **Hand-tweak in Blender:** open `rooms/<style>.blend`. Note that a rebuild overwrites it, so move
  lasting changes into the script.
- **New style:** add a palette, rebuild, then add the style in `src/room/themes.ts` and
  `src/house/rooms.ts`.
