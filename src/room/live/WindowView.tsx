import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { WeatherId } from '../../state/types'
import { getCloudPuffTexture } from '../../sky/cloudTexture'
import { HOUR } from '../../state/flags'
import { paintTexture } from './canvasText'
import { layoutFor } from './layout'

/** The painted window view is only used by the sketch and cocoa rooms (the Cabin looks onto real outdoors). */
const LAYOUT = layoutFor('sketch')

/**
 * What she sees through the window: her real local time of day (morning,
 * day, sunset, night) and the weather she chose (clouds, rain, snow, sun).
 * Painted on a canvas just outside the glass; weather particles drift in front.
 */
export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'night'

export function timeOfDay(d = new Date()): TimeOfDay {
  const h = HOUR ?? d.getHours() + d.getMinutes() / 60
  if (h >= 5.5 && h < 10) return 'morning'
  if (h >= 10 && h < 17) return 'day'
  if (h >= 17 && h < 20) return 'sunset'
  return 'night'
}

const SKY: Record<TimeOfDay, [string, string, string]> = {
  morning: ['#a9cfe8', '#f6d9c4', '#fdeee0'],
  day: ['#7fb8e6', '#b9dcf3', '#e8f4fb'],
  sunset: ['#7b6aa8', '#e895a7', '#ffc98e'],
  night: ['#0f1a33', '#243559', '#3c4a70'],
}

function paintView(ctx: CanvasRenderingContext2D, tod: TimeOfDay, weather: WeatherId) {
  const W = 512
  const H = 512
  let [top, mid, low] = SKY[tod]
  if (weather === 'rain' || weather === 'clouds') {
    // greyer, softer sky
    const grey = (c: string, k: number) => `#${new THREE.Color(c).lerp(new THREE.Color(tod === 'night' ? '#1b2233' : '#b8c2cc'), k).getHexString()}`
    const k = weather === 'rain' ? 0.6 : 0.35
    ;[top, mid, low] = [grey(top, k), grey(mid, k), grey(low, k)]
  }
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.7)
  g.addColorStop(0, top)
  g.addColorStop(0.55, mid)
  g.addColorStop(1, low)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // sun or moon
  if (weather !== 'rain') {
    const isNight = tod === 'night'
    const [sx, sy] = tod === 'morning' ? [W * 0.25, H * 0.42] : tod === 'sunset' ? [W * 0.72, H * 0.55] : [W * 0.68, H * 0.2]
    const r = isNight ? 22 : weather === 'sun' ? 34 : 26
    const glow = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, r * 4)
    glow.addColorStop(0, isNight ? 'rgba(240,240,255,0.5)' : 'rgba(255,244,214,0.9)')
    glow.addColorStop(1, 'rgba(255,244,214,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = isNight ? '#eef0ff' : '#fff6dc'
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  if (tod === 'night' && weather !== 'rain') {
    let seed = 3
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.3 + rand() * 0.6
      ctx.fillRect(rand() * W, rand() * H * 0.55, 2, 2)
    }
    ctx.globalAlpha = 1
  }
  // hills
  const snowy = weather === 'snow'
  const hill = (base: number, amp: number, color: string, ph: number) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, H)
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, base - Math.sin(x * 0.012 + ph) * amp - Math.sin(x * 0.031 + ph) * amp * 0.3)
    ctx.lineTo(W, H)
    ctx.fill()
  }
  const dim = tod === 'night' ? 0.45 : tod === 'sunset' ? 0.8 : 1
  const shade = (c: string) => `#${new THREE.Color(c).multiplyScalar(dim).getHexString()}`
  hill(H * 0.6, 16, shade(snowy ? '#dfe6f2' : '#a9c3b4'), 1)
  hill(H * 0.7, 14, shade(snowy ? '#f4f6fb' : '#8fb07d'), 3)
  // trees
  let seed = 11
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 9; i++) {
    const x = rand() * W
    const y = H * (0.72 + rand() * 0.12)
    const s = 26 + rand() * 30
    ctx.fillStyle = shade(snowy ? '#3f6b63' : '#5d8a55')
    ctx.beginPath()
    ctx.moveTo(x, y - s)
    ctx.lineTo(x - s * 0.4, y)
    ctx.lineTo(x + s * 0.4, y)
    ctx.fill()
    if (snowy) {
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(x, y - s)
      ctx.lineTo(x - s * 0.15, y - s * 0.6)
      ctx.lineTo(x + s * 0.15, y - s * 0.6)
      ctx.fill()
    }
  }
  // a little house with a lit window at night
  ctx.fillStyle = shade('#a07a6a')
  ctx.fillRect(W * 0.6, H * 0.7, 46, 30)
  ctx.fillStyle = shade(snowy ? '#ffffff' : '#c9775a')
  ctx.beginPath()
  ctx.moveTo(W * 0.6 - 6, H * 0.7)
  ctx.lineTo(W * 0.6 + 23, H * 0.7 - 22)
  ctx.lineTo(W * 0.6 + 52, H * 0.7)
  ctx.fill()
  ctx.fillStyle = tod === 'night' || tod === 'sunset' ? '#ffd36b' : shade('#6f8296')
  ctx.fillRect(W * 0.6 + 16, H * 0.7 + 8, 12, 10)
}

function Rain() {
  const N = 220
  const ref = useRef<THREE.LineSegments>(null)
  const { w, h } = { w: LAYOUT.window.size[0], h: LAYOUT.window.size[1] }
  const pos = useMemo(() => {
    const a = new Float32Array(N * 6)
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * w
      const y = (Math.random() - 0.5) * h
      const z = Math.random() * 0.25
      a.set([x, y, z, x - 0.01, y - 0.09, z], i * 6)
    }
    return a
  }, [w, h])
  useFrame((_, dt) => {
    const g = ref.current?.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (!g) return
    for (let i = 0; i < N; i++) {
      let y = g.getY(i * 2) - dt * 3.2
      if (y < -h / 2) y += h
      g.setY(i * 2, y)
      g.setY(i * 2 + 1, y - 0.09)
    }
    g.needsUpdate = true
  })
  return (
    <lineSegments ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#dfe8f2" transparent opacity={0.55} />
    </lineSegments>
  )
}

function Snow() {
  const N = 180
  const ref = useRef<THREE.Points>(null)
  const { w, h } = { w: LAYOUT.window.size[0], h: LAYOUT.window.size[1] }
  const pos = useMemo(() => {
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) a.set([(Math.random() - 0.5) * w, (Math.random() - 0.5) * h, Math.random() * 0.25], i * 3)
    return a
  }, [w, h])
  useFrame(({ clock }, dt) => {
    const g = ref.current?.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (!g) return
    for (let i = 0; i < N; i++) {
      let y = g.getY(i) - dt * (0.18 + (i % 5) * 0.04)
      if (y < -h / 2) y += h
      g.setY(i, y)
      g.setX(i, g.getX(i) + Math.sin(clock.elapsedTime + i) * 0.0008)
    }
    g.needsUpdate = true
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.028} transparent opacity={0.9} depthWrite={false} />
    </points>
  )
}

function Clouds({ dark }: { dark: boolean }) {
  const tex = getCloudPuffTexture()
  const ref = useRef<THREE.Group>(null)
  const puffs = useMemo(
    () => Array.from({ length: 14 }, (_, i) => ({ x: ((i * 0.37) % 1) * 3 - 1.5, y: 0.35 + ((i * 0.61) % 1) * 0.7, s: 0.35 + ((i * 0.29) % 1) * 0.35 })),
    [],
  )
  useFrame((_, dt) => {
    ref.current?.children.forEach((c) => {
      c.position.x += dt * 0.04
      if (c.position.x > 1.5) c.position.x = -1.5
    })
  })
  return (
    <group ref={ref} position={[0, 0, 0.01]}>
      {puffs.map((p, i) => (
        <sprite key={i} position={[p.x, p.y, 0]} scale={[p.s * 1.6, p.s, 1]}>
          <spriteMaterial map={tex} transparent opacity={0.75} color={dark ? '#7d879c' : '#ffffff'} depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}

export function WindowView({ weather, tod, still }: { weather: WeatherId; tod: TimeOfDay; still: boolean }) {
  const tex = useMemo(() => paintTexture(512, 512, (ctx) => paintView(ctx, tod, weather)), [tod, weather])
  const [w, h] = LAYOUT.window.size
  return (
    <group position={LAYOUT.window.center}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {(weather === 'clouds' || weather === 'rain') && !still && <Clouds dark={weather === 'rain' || tod === 'night'} />}
      {weather === 'rain' && !still && <Rain />}
      {weather === 'snow' && !still && <Snow />}
    </group>
  )
}
