import type { CompanionId, PaletteId, TreeId, WeatherId } from './types'

/** The choices offered at setup and in settings. Content only: safe to edit. */

/** Room colours. `wall` and `sofa` recolour those parts of the baked room; null = the style's own colours. */
export const PALETTES: { id: PaletteId; name: string; wall: string | null; sofa: string | null; swatch: string[] }[] = [
  { id: 'original', name: 'As painted', wall: null, sofa: null, swatch: ['#ece3cf', '#d6c7b0', '#8a6a4a'] },
  { id: 'blush', name: 'Blush', wall: '#f2d9d6', sofa: '#d99aa5', swatch: ['#f2d9d6', '#d99aa5', '#9c6b5e'] },
  { id: 'sage', name: 'Sage', wall: '#d7e2cf', sofa: '#8fae8b', swatch: ['#d7e2cf', '#8fae8b', '#6b5a44'] },
  { id: 'sky', name: 'Sky', wall: '#d6e6f2', sofa: '#8fb3d1', swatch: ['#d6e6f2', '#8fb3d1', '#6d6152'] },
  { id: 'lavender', name: 'Lavender', wall: '#e3dcef', sofa: '#a99bc9', swatch: ['#e3dcef', '#a99bc9', '#6e5d63'] },
]

export const TREES: { id: TreeId; name: string; blurb: string; leaf: string; accent: string }[] = [
  { id: 'olive', name: 'Olive tree', blurb: 'Silvery leaves, calm and steady', leaf: '#8fa77a', accent: '#5b6b3f' },
  { id: 'lemon', name: 'Lemon tree', blurb: 'Glossy leaves and little lemons', leaf: '#5f9a4e', accent: '#f2d25c' },
  { id: 'blossom', name: 'Blossom tree', blurb: 'Soft pink flowers in spring', leaf: '#7fa36a', accent: '#f4b8c8' },
]

export const TREE_MESSAGE = 'Your tree grows each week you show up for yourself. If you take a break, it simply waits for you.'

export const COMPANIONS: { id: CompanionId; name: string; blurb: string; fur: string; belly: string }[] = [
  { id: 'cat', name: 'Cat', blurb: 'Curls up and purrs while you work', fur: '#e0a46b', belly: '#f6e6d2' },
  { id: 'dog', name: 'Dog', blurb: 'Snoozes nearby and loves a stretch', fur: '#c9a27a', belly: '#f3e4cf' },
  { id: 'bunny', name: 'Bunny', blurb: 'Quiet, soft, and always nearby', fur: '#e9e4df', belly: '#ffffff' },
]

export const WEATHERS: { id: WeatherId; name: string }[] = [
  { id: 'clouds', name: 'Cloudy' },
  { id: 'rain', name: 'Rain' },
  { id: 'snow', name: 'Snow' },
  { id: 'sun', name: 'Sunny' },
]

export const TIMER_OPTIONS = [15, 25, 45]
export const BREAK_MINUTES = 5
export const ANXIOUS_FIRST_BLOCK = 10
