import type { RoomStyleId } from '../house/rooms'

/**
 * Everything that makes a room style look different lives here.
 * Room.tsx reads one of these; add a new entry to add a new style.
 */
export type RoomTheme = {
  id: RoomStyleId
  name: string
  /** Canvas clear colour behind the room. */
  background: string
  /** CSS gradient behind the canvas (shows around the round room). */
  backdrop: string
  wall: string
  wallTrim: string
  floor: string
  rug: string
  rugEdge: string
  wood: string
  woodDark: string
  curtain: { pattern: 'solid' | 'gingham'; a: string; b: string }
  books: string[]
  mug: string[]
  plantPot: string
  leaf: string
  lampShade: string
  outline: { color: string; thickness: number }
  /** Number of light bands in toon shading. More = softer. */
  toneSteps: number
  /** 'toon' = banded, illustrated light. 'soft' = smooth, more realistic light. */
  shading: 'toon' | 'soft'
  wallFinish: 'plaster' | 'stripes'
  windowView: 'meadow' | 'snowyDusk'
  sunColor: string
  ambient: number
  /** Optional extras that give each style its fun moment. */
  extras: {
    paperGrain: boolean
    dust: boolean
    snow: boolean
    steam: boolean
    fairyLights: boolean
    armchair: boolean
    inkAndPapers: boolean
    cocoaTreats: boolean
  }
}

export const THEMES: Record<RoomStyleId, RoomTheme> = {
  sketch: {
    id: 'sketch',
    name: 'Ink & Watercolor',
    background: '#f4ecdc',
    backdrop: 'radial-gradient(ellipse at 50% 35%, #fbf6ea 0%, #efe4cd 70%, #e6d7ba 100%)',
    wall: '#ece3cf',
    wallTrim: '#d9ccb0',
    floor: '#c9ab84',
    rug: '#b9cfc4',
    rugEdge: '#8fb0a5',
    wood: '#8a6a4a',
    woodDark: '#5e4630',
    curtain: { pattern: 'solid', a: '#5f9ea0', b: '#4b8486' },
    books: ['#c9b27c', '#8c5a3c', '#a7b79a', '#d8c9a3', '#6f8f8a'],
    mug: ['#f2ece0', '#a7c4c2'],
    plantPot: '#c58f6a',
    leaf: '#7fa26b',
    lampShade: '#efe0b8',
    outline: { color: '#3b2f2a', thickness: 0.018 },
    toneSteps: 4,
    shading: 'toon',
    wallFinish: 'plaster',
    windowView: 'meadow',
    sunColor: '#fff2d6',
    ambient: 1.0,
    extras: {
      paperGrain: true,
      dust: true,
      snow: false,
      steam: true,
      fairyLights: false,
      armchair: false,
      inkAndPapers: true,
      cocoaTreats: false,
    },
  },
  cocoa: {
    id: 'cocoa',
    name: 'Cozy Cocoa',
    background: '#2a1f2b',
    backdrop: 'radial-gradient(ellipse at 50% 35%, #fbe3d9 0%, #f3c9c4 55%, #d9a3ad 100%)',
    wall: '#a9bf9f',
    wallTrim: '#8ea686',
    floor: '#b7804f',
    rug: '#e9d8bd',
    rugEdge: '#c8463d',
    wood: '#b07a48',
    woodDark: '#7a4f2c',
    curtain: { pattern: 'gingham', a: '#c8463d', b: '#f6ead6' },
    books: ['#c8463d', '#3f6c8f', '#e2b04a', '#6f9a5a', '#f1e4cf'],
    mug: ['#f6ead6', '#c8463d'],
    plantPot: '#f1e4cf',
    leaf: '#5d8a4a',
    lampShade: '#f6d88f',
    outline: { color: '#3a2519', thickness: 0.016 },
    toneSteps: 3,
    shading: 'soft',
    wallFinish: 'stripes',
    windowView: 'snowyDusk',
    sunColor: '#ffd9b3',
    ambient: 0.8,
    extras: {
      paperGrain: false,
      dust: false,
      snow: true,
      steam: true,
      fairyLights: true,
      armchair: true,
      inkAndPapers: false,
      cocoaTreats: true,
    },
  },
}
