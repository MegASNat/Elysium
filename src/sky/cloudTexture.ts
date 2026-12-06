import * as THREE from 'three'

/**
 * A soft, round "puff" drawn on a canvas at runtime.
 * Clouds are built from many of these overlapping, which gives the blurry,
 * dreamy look without shipping any image files (and without copying any
 * existing film or game art).
 */
let cached: THREE.CanvasTexture | null = null

export function getCloudPuffTexture(): THREE.CanvasTexture {
  if (cached) return cached

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const r = size / 2
  const gradient = ctx.createRadialGradient(r, r, 0, r, r, r)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.85)')
  gradient.addColorStop(0.7, 'rgba(255,255,255,0.25)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  cached = new THREE.CanvasTexture(canvas)
  cached.colorSpace = THREE.SRGBColorSpace
  return cached
}
