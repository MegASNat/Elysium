"""Colours, lights and extras for each room style.

Edit a value here, re-run build_rooms.py, and the .blend and .glb are rebuilt.
Keys match the style ids in src/house/rooms.ts ('sketch', 'cocoa').
"""

PALETTES = {
    "sketch": {
        "name": "Ink & Watercolor",
        "wall": "#ece3cf",
        "trim": "#d9ccb0",
        "wall_finish": "plaster",
        "floor": "#c9ab84",
        "rug": "#b9cfc4",
        "rug_edge": "#8fb0a5",
        "wood": "#8a6a4a",
        "wood_dark": "#5e4630",
        "window_paint": "#fbf7ee",
        "curtain": ("solid", "#5f9ea0", "#4b8486"),
        "books": ["#c9b27c", "#8c5a3c", "#a7b79a", "#d8c9a3", "#6f8f8a", "#b98b73"],
        "mug": ["#f2ece0", "#a7c4c2"],
        "drink": "#7a4b2a",
        "plant_pot": "#c58f6a",
        "leaf": "#7fa26b",
        "lamp_shade": "#efe0b8",
        "armchair": "#d6c7b0",
        "canvas": ["#f4ead2", "#a9c7c0", "#d9b48f", "#8fae86"],
        "view": "meadow",
        # lights (Blender units: sun W/m², others W)
        "sun": ("#fff0d0", 4.5),
        "world": ("#f6ecda", 0.45),
        "fill": ("#fff4e2", 120),
        "lamp": ("#ffd59a", 35),
        "exposure": 0.0,
    },
    "cocoa": {
        "name": "Cozy Cocoa",
        "wall": "#a9bf9f",
        "wall_stripe": "#b7cbad",
        "trim": "#8ea686",
        "wall_finish": "stripes",
        "floor": "#b7804f",
        "rug": "#e9d8bd",
        "rug_edge": "#c8463d",
        "wood": "#b07a48",
        "wood_dark": "#7a4f2c",
        "window_paint": "#f6ead6",
        "curtain": ("gingham", "#c8463d", "#f6ead6"),
        "books": ["#c8463d", "#3f6c8f", "#e2b04a", "#6f9a5a", "#f1e4cf", "#9b5d73"],
        "mug": ["#f6ead6", "#c8463d"],
        "drink": "#6b3f2a",
        "plant_pot": "#f1e4cf",
        "leaf": "#5d8a4a",
        "lamp_shade": "#f6d88f",
        "armchair": "#d9a648",
        "canvas": ["#f6ead6", "#c8463d", "#e2b04a", "#6f9a5a"],
        "view": "snowy_dusk",
        "sun": ("#9fb4e6", 0.8),  # cool moonlight through the window
        "world": ("#4a3a4e", 0.3),
        "fill": ("#ffd2c2", 50),
        "lamp": ("#ffb866", 80),
        "exposure": 0.2,
    },
}
