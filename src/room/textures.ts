import * as THREE from 'three'

/** Small helpers that paint textures on a <canvas> at runtime (no image files). */

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Banded light ramp for MeshToonMaterial: fewer steps = more cartoony. */
export function toonGradient(steps: number): THREE.DataTexture {
  const data = new Uint8Array(steps * 4)
  for (let i = 0; i < steps; i++) {
    const v = Math.round(120 + (135 * i) / Math.max(1, steps - 1))
    data.set([v, v, v, 255], i * 4)
  }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat)
  t.minFilter = THREE.NearestFilter
  t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  return t
}

/** Checked "gingham" cloth, like a farmhouse curtain. */
export function gingham(a: string, b: string): THREE.CanvasTexture {
  const t = canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = b
    ctx.fillRect(0, 0, 64, 64)
    ctx.globalAlpha = 0.55
    ctx.fillStyle = a
    ctx.fillRect(0, 0, 32, 64)
    ctx.fillRect(0, 0, 64, 32)
    ctx.globalAlpha = 1
    ctx.fillRect(0, 0, 32, 32)
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 7)
  t.magFilter = THREE.NearestFilter
  return t
}

// Deterministic random so the painted views look the same every visit.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
}

function hills(ctx: CanvasRenderingContext2D, baseY: number, amp: number, color: string, seed: number, W: number, H: number) {
  const r = rng(seed)
  const f1 = 0.5 + r() * 1.5
  const p1 = r() * 6
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, H)
  for (let x = 0; x <= W; x += 8) {
    ctx.lineTo(x, baseY - Math.sin((x / W) * Math.PI * f1 + p1) * amp - Math.sin(x * 0.03 + p1) * amp * 0.2)
  }
  ctx.lineTo(W, H)
  ctx.closePath()
  ctx.fill()
}

/** Watercolour meadow with hills, a lake and tall cypress trees. */
function paintMeadow(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.55)
  sky.addColorStop(0, '#dfe9ea')
  sky.addColorStop(1, '#f6f1e2')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  const r = rng(7)
  for (let i = 0; i < 26; i++) blob(ctx, r() * W, r() * H * 0.35, 30 + r() * 50, '#ffffff', 0.25)
  hills(ctx, H * 0.5, 18, '#b8cdc9', 3, W, H)
  hills(ctx, H * 0.56, 14, '#a7c09a', 5, W, H)
  // lake
  ctx.fillStyle = '#a9cfd8'
  ctx.beginPath()
  ctx.ellipse(W * 0.55, H * 0.72, W * 0.32, H * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#c9e2e6'
  ctx.fillRect(W * 0.35, H * 0.71, W * 0.35, 2)
  // foreground trees: soft watercolour blobs
  for (let i = 0; i < 90; i++) {
    const x = r() * W
    const y = H * 0.66 + r() * H * 0.34
    if (Math.abs(x - W * 0.55) < W * 0.3 && Math.abs(y - H * 0.72) < H * 0.06) continue
    blob(ctx, x, y, 14 + r() * 22, r() > 0.5 ? '#86a86e' : '#6e9461', 0.35)
  }
  // cypress trees
  for (const [x, h] of [[0.18, 0.45], [0.24, 0.32], [0.86, 0.3]] as const) {
    ctx.fillStyle = '#5d7f55'
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    ctx.ellipse(W * x, H * (0.78 - h / 2), W * 0.025, H * h * 0.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  // light ink scribbles for the sketch feel
  ctx.strokeStyle = 'rgba(59,47,42,0.35)'
  ctx.lineWidth = 1.2
  for (let i = 0; i < 40; i++) {
    const x = r() * W
    const y = H * 0.6 + r() * H * 0.4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + 6, y - 6, x + 12 + r() * 10, y)
    ctx.stroke()
  }
}

/** Pink-violet winter sunset over snowy hills and pines, with a tiny glowing cottage. */
function paintSnowyDusk(ctx: CanvasRenderingContext2D, W: number, H: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7)
  sky.addColorStop(0, '#8c7bb8')
  sky.addColorStop(0.45, '#e7a3bf')
  sky.addColorStop(1, '#ffd2a6')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  // sun
  const sun = ctx.createRadialGradient(W * 0.62, H * 0.58, 4, W * 0.62, H * 0.58, 80)
  sun.addColorStop(0, '#fff3d6')
  sun.addColorStop(0.3, '#ffd59a')
  sun.addColorStop(1, 'rgba(255,213,154,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, W, H)
  hills(ctx, H * 0.66, 16, '#e9e3f2', 11, W, H)
  hills(ctx, H * 0.76, 12, '#fbf7fb', 13, W, H)
  // pines
  const r = rng(21)
  const pine = (x: number, y: number, s: number) => {
    ctx.fillStyle = '#2f5d5a'
    ctx.strokeStyle = '#1d2a2a'
    ctx.lineWidth = 2
    for (let k = 0; k < 3; k++) {
      const yy = y - k * s * 0.55
      ctx.beginPath()
      ctx.moveTo(x, yy - s * 0.9)
      ctx.lineTo(x - s * (0.55 - k * 0.12), yy)
      ctx.lineTo(x + s * (0.55 - k * 0.12), yy)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - s * 0.3, yy - 3, s * 0.6, 3)
      ctx.fillStyle = '#2f5d5a'
    }
  }
  for (let i = 0; i < 9; i++) pine(r() * W, H * (0.7 + r() * 0.1), 30 + r() * 30)
  // tiny cottage with a warm window
  const cx = W * 0.72
  const cy = H * 0.74
  ctx.fillStyle = '#7c5a6e'
  ctx.fillRect(cx - 26, cy - 24, 52, 30)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(cx - 34, cy - 22)
  ctx.lineTo(cx, cy - 48)
  ctx.lineTo(cx + 34, cy - 22)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffd36b'
  ctx.fillRect(cx - 8, cy - 14, 14, 12)
  // bare branch silhouettes at the top, frosted
  ctx.strokeStyle = '#4a3a55'
  ctx.lineWidth = 3
  for (let i = 0; i < 4; i++) {
    let x = r() * W
    let y = 0
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 50
      y += 18 + r() * 14
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

export function windowView(kind: 'meadow' | 'snowyDusk'): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx) => (kind === 'meadow' ? paintMeadow(ctx, 512, 512) : paintSnowyDusk(ctx, 512, 512)))
}

// ───────────── Surface textures (subtle, so objects read as real materials) ─────────────

function shade(hex: string, amt: number): string {
  const c = new THREE.Color(hex)
  c.offsetHSL(0, 0, amt)
  return `#${c.getHexString()}`
}

/** Wood grain: soft wavy streaks in light and dark tones of the base colour. */
export function woodGrain(base: string): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 256, 256)
    const r = rng(9)
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = r() > 0.5 ? shade(base, -0.06) : shade(base, 0.05)
      ctx.globalAlpha = 0.35 + r() * 0.35
      ctx.lineWidth = 1 + r() * 2.5
      const y0 = r() * 256
      ctx.beginPath()
      for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y0 + Math.sin(x * 0.03 + i) * 4)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/** Floorboards for the round floor: planks with seams and tone variation. */
export function floorPlanks(base: string): THREE.CanvasTexture {
  const t = canvasTexture(512, 512, (ctx) => {
    const r = rng(17)
    const plank = 512 / 10
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = shade(base, (r() - 0.5) * 0.07)
      ctx.fillRect(0, i * plank, 512, plank)
      // grain
      for (let k = 0; k < 6; k++) {
        ctx.strokeStyle = shade(base, -0.05)
        ctx.globalAlpha = 0.3
        ctx.lineWidth = 1
        const y = i * plank + r() * plank
        ctx.beginPath()
        ctx.moveTo(0, y)
        for (let x = 0; x <= 512; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + k) * 2)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      // seams: long edge + staggered butt joints
      ctx.fillStyle = shade(base, -0.16)
      ctx.fillRect(0, i * plank, 512, 2)
      const off = r() * 512
      ctx.fillRect(off, i * plank, 2, plank)
      ctx.fillRect((off + 256) % 512, i * plank, 2, plank)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 4)
  return t
}

/** Wall finish: chalky plaster for the sketch room, soft striped wallpaper for cocoa. */
export function wallFinish(base: string, kind: 'plaster' | 'stripes'): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 256, 256)
    const r = rng(5)
    if (kind === 'stripes') {
      ctx.fillStyle = shade(base, 0.035)
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 0, 14, 256)
      ctx.fillStyle = shade(base, -0.05)
      for (let y = 16; y < 256; y += 32) for (let x = 23; x < 256; x += 32) ctx.fillRect(x - 1.5, y - 1.5, 3, 3)
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = r() > 0.5 ? shade(base, 0.04) : shade(base, -0.04)
      ctx.globalAlpha = 0.25
      ctx.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3)
    }
    ctx.globalAlpha = 1
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(kind === 'stripes' ? 14 : 8, 2)
  return t
}
