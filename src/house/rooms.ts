/**
 * The rooms in the student's house. v1 has one. Each room stands for a part
 * of the student; more unlock later (see docs/PRD.md, "The house").
 * The house drawing gets one window per room, so it widens as this grows.
 */
export type RoomStyleId = 'sketch' | 'cocoa' | 'cabin'

export type HouseRoom = {
  id: string
  name: string
  purpose: string
}

export const HOUSE_ROOMS: HouseRoom[] = [
  { id: 'study', name: 'My study room', purpose: 'A calm place to focus after your check-in.' },
]

export const ROOM_STYLES: { id: RoomStyleId; name: string; blurb: string; swatch: string[] }[] = [
  {
    id: 'sketch',
    name: 'Ink & Watercolor',
    blurb: 'Soft paper tones, teal curtains, a window to green hills.',
    swatch: ['#f3ead8', '#5f9ea0', '#8a6a4a'],
  },
  {
    id: 'cocoa',
    name: 'Cozy Cocoa',
    blurb: 'Warm and snug: checked curtains, cocoa mugs, snow outside.',
    swatch: ['#a9bf9f', '#c8463d', '#f6ead6'],
  },
]

const STYLE_KEY = 'elysium.roomStyle.v1'

export function loadRoomStyle(): RoomStyleId {
  try {
    const v = localStorage.getItem(STYLE_KEY)
    return v === 'cocoa' || v === 'sketch' ? v : 'sketch'
  } catch {
    return 'sketch'
  }
}

export function saveRoomStyle(style: RoomStyleId): void {
  try {
    localStorage.setItem(STYLE_KEY, style)
  } catch {
    /* storage unavailable; the choice just won't persist */
  }
}

/**
 * The houses offered under the house drawing (v3): names only. The Cabin is the base design
 * every house builds on; the others are placeholders until they are modelled in Blender.
 */
export const HOUSES: { id: string; name: string; style: RoomStyleId | null }[] = [
  { id: 'cabin', name: 'Cabin', style: 'sketch' }, // switches to 'cabin' when the Blender cabin is baked
  { id: 'parisian', name: 'Parisian apartment', style: null },
]
