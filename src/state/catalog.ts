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

// Ids are kept from v2 so saved choices still work; names and looks follow Meg's reference pictures.
export const TREES: { id: TreeId; name: string; blurb: string; leaf: string; accent: string }[] = [
  { id: 'olive', name: 'Leafy tree', blurb: 'Bright green leaves in a cream pot', leaf: '#8fbf4a', accent: '#ece4d2' },
  { id: 'lemon', name: 'Red maple', blurb: 'Fiery leaves on a curving trunk', leaf: '#d8431f', accent: '#4a2e22' },
  { id: 'blossom', name: 'Blossom bonsai', blurb: 'Pink blossoms over soft moss', leaf: '#f48fb1', accent: '#8fc3c4' },
]

export const TREE_MESSAGE = 'Your tree starts as a seed in its pot and grows each week you show up for yourself. If you take a break, it simply waits for you.'
/** No streaks: missing days pauses the tree, it never wilts or resets. Shown at the first check-in, in Settings and on the tree. */
export const TREE_PAUSE_MESSAGE =
  'There’s no streak to lose here. If you miss a day or a week, your tree just pauses and waits for you. It never wilts, and every brave start still counts.'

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

/**
 * Gifts for coming back (v8). Each opens when the tree reaches a stage, and the tree only
 * grows (one stage per week with 3 brave starts), so nothing is ever taken away.
 * Roughly: stage 1 ≈ your first good week, stage 4 ≈ a month of showing up.
 */
export type Reward = { id: string; name: string; blurb: string; stage: number; kind: 'decor' | 'fireflies' }
export const REWARDS: Reward[] = [
  { id: 'notebooks', name: 'Stack of notebooks', blurb: 'Three notebooks on your desk', stage: 1, kind: 'decor' },
  { id: 'pencils', name: 'Pencil cup', blurb: 'Pencils and a pen in a little cup', stage: 1, kind: 'decor' },
  { id: 'fireflies', name: 'Firefly colours', blurb: 'Gold, rose, mint or lilac light', stage: 2, kind: 'fireflies' },
  { id: 'globe', name: 'Desk globe', blurb: 'A small globe for faraway thoughts', stage: 3, kind: 'decor' },
  { id: 'cushion', name: 'Floor cushion', blurb: 'A soft cushion by the armchair', stage: 4, kind: 'decor' },
  { id: 'mug', name: 'Warm mug', blurb: 'Something cozy to sip while you study', stage: 5, kind: 'decor' },
  { id: 'star', name: 'Star lantern', blurb: 'A glowing star on top of your bookshelf', stage: 6, kind: 'decor' },
]

export const FIREFLY_COLORS: { id: string; name: string; color: string }[] = [
  { id: 'gold', name: 'Gold', color: '#ffd27a' },
  { id: 'rose', name: 'Rose', color: '#ffb0c4' },
  { id: 'mint', name: 'Mint', color: '#b4f2cf' },
  { id: 'lilac', name: 'Lilac', color: '#d6c6ff' },
]
