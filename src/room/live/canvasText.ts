import { useSyncExternalStore } from 'react'
import * as THREE from 'three'

/** Paint on a canvas and use it as a texture. Used for book spines, the clock face and labels. */
export function paintTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void, existing?: THREE.CanvasTexture) {
  const canvas = (existing?.image as HTMLCanvasElement | undefined) ?? document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, w, h)
  paint(ctx)
  const tex = existing ?? new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export const FONT = "'Quicksand', 'Nunito', sans-serif"
/** Labels in the room (the brave-starts sign): the same rounded type as the interface. */
export const HAND = FONT

let fontsReady = false
const waiting = new Set<() => void>()
if (typeof document !== 'undefined' && document.fonts) {
  Promise.all([document.fonts.load(`700 40px ${FONT}`), document.fonts.load(`700 40px ${HAND}`)])
    .catch(() => undefined)
    .then(() => {
      fontsReady = true
      waiting.forEach((f) => f())
    })
} else fontsReady = true

/** True once the canvas fonts have loaded, so textures painted with them can repaint. */
export function useFontsReady() {
  return useSyncExternalStore(
    (cb) => {
      waiting.add(cb)
      return () => void waiting.delete(cb)
    },
    () => fontsReady,
  )
}
