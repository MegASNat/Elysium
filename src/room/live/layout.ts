/**
 * Where the live (non-baked) objects sit, in the same coordinates as the
 * Blender scene (blender/scripts/build_rooms.py uses T(x, y, z) for these).
 * If furniture moves in Blender, update the matching numbers here.
 */
type V3 = [number, number, number]

const faceCenter = (x: number, z: number) => Math.atan2(-x, -z)

export const LAYOUT = {
  desk: { pos: [0, 0, -3.35] as V3, top: 0.82 },
  clock: { pos: [-0.56, 0.82, -3.5] as V3, rotY: 0.35 },
  shelf: {
    pos: [3.0, 0, -2.55] as V3,
    rotY: faceCenter(3.0, -2.55),
    // shelf boards (top surface) and the usable width on each, left to right (local x)
    rows: [
      { y: 0.065, x0: -0.4, x1: 0.4 },
      { y: 0.495, x0: -0.4, x1: 0.17 }, // small plant on the right
      { y: 0.925, x0: -0.4, x1: 0.4 },
      { y: 1.355, x0: -0.4, x1: 0.13 }, // keepsake box on the right
    ],
    topY: 1.8,
  },
  sofa: { pos: [-2.4, 0, -0.9] as V3, rotY: faceCenter(-2.4, -0.9), seatY: 0.54 },
  tree: { pos: [1.35, 0, -3.25] as V3 },
  window: { center: [0, 2.0, -4.55] as V3, size: [2.4, 2.3] as [number, number], glassZ: -4.12 },
}

/** Camera poses: free look around the room, and the locked focus view on desk + window. */
export const CAMERA = {
  start: [0.6, 3.3, 7.2] as V3,
  free: { pos: [0, 2.3, 4.6] as V3, target: [0, 1.25, -1.8] as V3 },
  focus: { pos: [0.25, 1.72, -1.05] as V3, target: [-0.05, 1.32, -3.9] as V3 },
}
