import type { RoomStyleId } from '../house/rooms'

/**
 * App-side settings for each room style. The room itself (shapes, colours, materials and
 * light) is built in Blender: see blender/scripts/palettes.py and blender/README.md.
 * Add a style: add it to palettes.py, rebuild, then add an entry here and in house/rooms.ts.
 */
export type RoomTheme = {
  id: RoomStyleId
  name: string
  /** CSS gradient behind the canvas (shows around the round room). */
  backdrop: string
  /** Ink outline around furniture, or null for none. Thickness is in metres. */
  outline: { color: string; thickness: number } | null
  /** Bloom strength on the lamp, fairy lights and window. */
  glow: number
  extras: {
    paperGrain: boolean
    dust: boolean
    steam: boolean
  }
}

export const THEMES: Record<RoomStyleId, RoomTheme> = {
  sketch: {
    id: 'sketch',
    name: 'Ink & Watercolor',
    backdrop: 'radial-gradient(ellipse at 50% 35%, #fbf6ea 0%, #efe4cd 70%, #e6d7ba 100%)',
    outline: { color: '#3b2f2a', thickness: 0.008 },
    glow: 0.35,
    extras: { paperGrain: true, dust: false, steam: true },
  },
  cocoa: {
    id: 'cocoa',
    name: 'Cozy Cocoa',
    backdrop: 'radial-gradient(ellipse at 50% 35%, #3a2c3c 0%, #2a1f2b 60%, #1d1520 100%)',
    outline: null,
    glow: 0.7,
    extras: { paperGrain: false, dust: false, steam: true },
  },
  cabin: {
    id: 'cabin',
    name: 'Cabin',
    backdrop: 'linear-gradient(180deg, #8ec5ef 0%, #cfe8f8 60%, #e8f3e2 100%)',
    outline: null,
    glow: 0.45,
    extras: { paperGrain: false, dust: false, steam: false },
  },
  parisian: {
    id: 'parisian',
    name: 'Parisian apartment',
    backdrop: 'linear-gradient(180deg, #9cc3e6 0%, #dbe8f2 60%, #e9e2d6 100%)',
    outline: null,
    glow: 0.45,
    extras: { paperGrain: false, dust: false, steam: false },
  },
}
