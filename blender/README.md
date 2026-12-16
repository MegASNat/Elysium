# blender/: the 3D room source

Everything 3D in Elysium starts here. The rooms are built **from code** with Blender's Python API,
so they can be rebuilt any time and every change is visible in git.

```
blender/
  scripts/
    build_rooms.py      builds each house: models, materials, lights, bake, export
    palettes.py         colours, light strengths and extras per style  ← start here to restyle
    check_overlaps.py   finds flickering (z-fighting) faces in a built .blend
  rooms/
    cabin.blend         the editable Cabin scene (open it in Blender)
    parisian.blend      the editable Parisian apartment scene
    sketch.blend,       the first two room styles (Ink & Watercolor, Cozy Cocoa), kept for
    cocoa.blend         history; the live site shows only the Cabin and the Parisian apartment
  renders/           preview stills from the app's camera (made with --preview)
```

The app only loads the exported results in `public/models/rooms/`.

## Rebuild the rooms

Run from the repo root (Blender 5.2 or newer; the path below is the macOS default):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P blender/scripts/build_rooms.py
```

Options go after `--`, for example `-- parisian --preview --no-bake`:

| Option | What it does |
| --- | --- |
| `cabin` / `parisian` | build only that house (default: all styles in palettes.py) |
| `--preview` | also render `renders/<style>-preview.jpg` (inside) and `renders/<style>-outside.jpg` |
| `--no-bake` | stop after saving the `.blend` (about a minute; good for layout work) |
| `--samples 256` | Cycles samples for the light bake (more = less grain, slower) |
| `--size 2048` | bake atlas size in pixels |

A full build with baking takes about 20 to 40 minutes per house at `--size 3072`.

## Check for flicker after every change

Faces of two pieces that sit in the same plane and face the same way flicker in the browser.
Every shell piece is a closed solid that butts its neighbours, and this check proves it:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b blender/rooms/cabin.blend -P blender/scripts/check_overlaps.py
```

It lists every overlapping pair (same plane within 2 mm, same facing, more than 1 cm²) and must
end with `0 overlapping pairs`.

## The houses

Both houses share one footprint, so `src/room/live/layout.ts` works for both: inside x ±3.6,
back wall at three z = -4.2, open dollhouse front at z = +2.0 with a painted trim over every cut
end, back window centred and 2.1 wide, nothing built outside the window.

- **Cabin:** gable roof (eaves 2.7, ridge 4.6) with exposed rafters, board-and-batten inside,
  honey siding, fieldstone foundation and chimney, standing-seam roof.
- **Both houses (v7, current bake):** golden-hour sun, peach sky fill, an amber floor lamp, fairy
  lights along the walls and two candle lanterns, baked lamp on and lamp off.
- **Parisian apartment:** top floor of a Haussmann building. Ceiling 3.4 with a plaster cornice
  and rose, oak boiserie, herringbone parquet, French window with a wrought-iron rail and red
  geraniums; outside, limestone down to the street at y = -7.0 and a zinc mansard with dormers.

## What the script uses from Blender

- **Modelling:** closed extruded solids, mitred profile sweeps (skirting, dado rail, cornices,
  string courses), bmesh primitives, bevel modifiers with hardened normals, curves turned into
  tubes (wrought iron), straight pleated curtains.
- **Materials (procedural PBR):** wood grain, floor planks, herringbone parquet (per-plank tone),
  board-and-batten, lap siding, fieldstone, ashlar limestone, standing-seam metal and zinc, sage
  toile, rug rings with fabric sheen.
- **Light:** Cycles global illumination with a sun through the window, a soft area fill, a warm
  floor lamp, and a bake-only ground (meadow or street) for bounce light. AgX tone mapping.
- **Bake and export:** meshes are joined into Shell, Props and Lamp, unwrapped with Smart UV
  Project into shared atlases (outside pieces get a third of the texels so the inside stays
  crisp), and Cycles bakes light, soft shadows, bounce light and contact
  shadows into textures twice (lamp on and lamp off). The GLB is Draco-compressed.

## Change something

- **Colours or light:** edit `scripts/palettes.py`, rebuild.
- **Move or add furniture:** edit `build_props()` in `build_rooms.py`. Positions use the app's
  coordinates through `T(x, y, z)` (y is up, the camera looks toward -z).
- **Hand-tweak in Blender:** open `rooms/<style>.blend`. Note that a rebuild overwrites it, so move
  lasting changes into the script.
- **New style:** add a palette, rebuild, then add the style in `src/room/themes.ts` and
  `src/house/rooms.ts`.
