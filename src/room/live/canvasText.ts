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

export const FONT = "'Nunito', system-ui, sans-serif"
