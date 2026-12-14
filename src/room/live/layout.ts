/**
 * Where the live (non-baked) objects sit, in the same coordinates as the
 * Blender scene (blender/scripts/build_rooms.py uses T(x, y, z) for these).
 * If furniture moves in Blender, update the matching numbers here.
 */
import type { RoomStyleId } from '../../house/rooms'
import { useElysium } from '../../state/store'

type V3 = [number, number, number]

const faceCenter = (x: number, z: number) => Math.atan2(-x, -z)

// Shelf boards (top surface) and the usable width on each, in the shelf's own unscaled units.
const SHELF_ROWS = [
  { y: 0.065, x0: -0.4, x1: 0.4 },
  { y: 0.495, x0: -0.4, x1: 0.4 },
  { y: 0.925, x0: -0.4, x1: 0.4 },
  { y: 1.355, x0: -0.4, x1: 0.4 },
]

const BASE = {
  desk: { pos: [0, 0, -3.35] as V3, top: 0.82 },
  clock: { pos: [-0.56, 0.82, -3.5] as V3, rotY: 0.35 },
  shelf: { pos: [3.0, 0, -2.55] as V3, rotY: faceCenter(3.0, -2.55), scale: 1, rows: SHELF_ROWS, topY: 1.8 },
  sofa: { pos: [-2.4, 0, -0.9] as V3, rotY: faceCenter(-2.4, -0.9), seatY: 0.54 },
  tree: { pos: [1.35, 0, -3.25] as V3 },
  window: { center: [0, 2.0, -4.55] as V3, size: [2.4, 2.3] as [number, number], glassZ: -4.12 },
}
export type Layout = typeof BASE

/**
 * The Cabin (v3): a bigger room inside a real wooden house. The bookshelf is the same unit
 * 1.35 times bigger, against the right wall; the window is an open frame onto the outdoors.
 */
const CABIN: Layout = {
  ...BASE,
  shelf: { pos: [3.3, 0, -2.0], rotY: -Math.PI / 2, scale: 1.35, rows: SHELF_ROWS, topY: 1.8 },
  sofa: { pos: [-2.6, 0, -0.6], rotY: faceCenter(-2.6, -0.6), seatY: 0.54 },
  window: { center: [0, 2.0, -4.5], size: [2.1, 2.1], glassZ: -4.18 },
}

/** The Parisian apartment is built on the Cabin's floor plan (same furniture spots). */
export const layoutFor = (style: RoomStyleId): Layout => (style === 'cabin' || style === 'parisian' ? CABIN : BASE)

/** The layout of the room she is in. */
export function useLayout(): Layout {
  return layoutFor(useElysium().profile.style)
}

/** Camera poses: the whole-house view on entry, free look, and the desk view (focus). */
export type CameraPoses = {
  start: V3
  free: { pos: V3; target: V3 }
  focus: { pos: V3; target: V3 }
  /** Orbit limits, so she never sees behind the set or under the ground. */
  limits: { maxDistance: number; azimuth: number; minPolar: number; maxPolar: number }
}

const BASE_CAMERA: CameraPoses = {
  start: [0.6, 3.3, 7.2],
  free: { pos: [0, 2.3, 4.6], target: [0, 1.25, -1.8] },
  focus: { pos: [0.25, 1.72, -1.05], target: [-0.05, 1.32, -3.9] },
  limits: { maxDistance: 8, azimuth: Math.PI / 3.2, minPolar: Math.PI / 4, maxPolar: Math.PI / 2.05 },
}

const CABIN_CAMERA: CameraPoses = {
  // Arrives from far out in the meadow and settles on the whole cabin, roof and all.
  start: [2.5, 6.5, 22],
  free: { pos: [0, 3.2, 11.5], target: [0, 1.9, -1.2] },
  focus: BASE_CAMERA.focus,
  limits: { maxDistance: 16, azimuth: 1.15, minPolar: Math.PI / 5, maxPolar: 1.47 },
}

const PARISIAN_CAMERA: CameraPoses = {
  // Arrives from across the courtyard and settles on the open apartment, its roof and the floors below.
  start: [3, 5, 24],
  free: { pos: [0, 2.6, 12.5], target: [0, 1.2, -1.2] },
  focus: BASE_CAMERA.focus,
  limits: { maxDistance: 16, azimuth: 1.15, minPolar: Math.PI / 5, maxPolar: 1.62 },
}

export const cameraFor = (style: RoomStyleId): CameraPoses =>
  style === 'cabin' ? CABIN_CAMERA : style === 'parisian' ? PARISIAN_CAMERA : BASE_CAMERA

/** The camera pose that puts the bookshelf in the middle of the screen, facing her. */
export function shelfPose(l: Layout): { pos: V3; target: V3 } {
  const { pos, rotY, scale, topY } = l.shelf
  const h = topY * scale
  const centre: V3 = [pos[0], h / 2 + 0.05, pos[2]]
  const dist = (h / 2 + 0.25) / Math.tan((22.5 * Math.PI) / 180) + 0.3
  return { pos: [pos[0] + Math.sin(rotY) * dist, centre[1] + 0.1, pos[2] + Math.cos(rotY) * dist], target: centre }
}
