import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { FONT, paintTexture } from './canvasText'
import { useLayout } from './layout'

/**
 * The desk clock: shows the time of day, and during a session a soft ring for
 * the time left in the block (blue while focusing, warm during a break).
 * In focus mode it is the only thing she can click.
 */
export type ClockState = { phase: 'idle' | 'focus' | 'break' | 'between' | 'paused'; fraction: number; minutesLeft: number }

function drawFace(ctx: CanvasRenderingContext2D, now: Date, s: ClockState) {
  const W = 512
  const c = W / 2
  ctx.fillStyle = '#fbf6ea'
  ctx.beginPath()
  ctx.arc(c, c, 250, 0, Math.PI * 2)
  ctx.fill()
  // hour ticks
  ctx.strokeStyle = '#c9b89a'
  ctx.lineWidth = 6
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(c + Math.sin(a) * 196, c - Math.cos(a) * 196)
    ctx.lineTo(c + Math.sin(a) * 214, c - Math.cos(a) * 214)
    ctx.stroke()
  }
  // session ring
  if (s.phase !== 'idle') {
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(0,0,0,0.06)'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.arc(c, c, 232, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = s.phase === 'break' || s.phase === 'between' ? '#f0a46a' : '#7fb2de'
    ctx.beginPath()
    ctx.arc(c, c, 232, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, s.fraction))
    ctx.stroke()
  }
  ctx.fillStyle = '#4a3a2a'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 104px ${FONT}`
  ctx.fillText(now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''), c, c - 12)
  ctx.font = `700 40px ${FONT}`
  ctx.fillStyle = '#8a7a64'
  const label =
    s.phase === 'focus'
      ? `${s.minutesLeft} min left`
      : s.phase === 'break'
        ? `break · ${s.minutesLeft} min`
        : s.phase === 'paused'
          ? 'paused'
          : s.phase === 'between'
            ? 'ready when you are'
            : ''
  ctx.fillText(label, c, c + 76)
}

export function DeskClock({ state, onClick, clickable }: { state: ClockState; onClick?: () => void; clickable: boolean }) {
  const LAYOUT = useLayout()
  const [hover, setHover] = useState(false)
  const tex = useMemo(() => paintTexture(512, 512, () => {}), [])
  const last = useRef('')
  const glow = useRef<THREE.Mesh>(null)

  useEffect(() => {
    if (!clickable) return
    document.body.style.cursor = hover ? 'pointer' : ''
    return () => void (document.body.style.cursor = '')
  }, [hover, clickable])

  useFrame(({ clock }) => {
    const now = new Date()
    const key = `${now.getMinutes()}|${state.phase}|${state.minutesLeft}|${Math.round(state.fraction * 200)}`
    if (key !== last.current) {
      last.current = key
      paintTexture(512, 512, (ctx) => drawFace(ctx, now, state), tex)
    }
    if (glow.current) (glow.current.material as THREE.MeshBasicMaterial).opacity = clickable ? 0.18 + Math.sin(clock.elapsedTime * 2) * 0.08 : 0
  })

  return (
    <group
      position={LAYOUT.clock.pos}
      rotation={[0, LAYOUT.clock.rotY, 0]}
      onClick={(e) => {
        if (!clickable) return
        e.stopPropagation()
        onClick?.()
      }}
      onPointerOver={() => setHover(true)}
      onPointerOut={() => setHover(false)}
      scale={hover && clickable ? 1.06 : 1}
    >
      {/* wooden body standing on two little feet */}
      <mesh position={[0, 0.13, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.115, 0.115, 0.06, 40]} />
        <meshStandardMaterial color="#9a6e47" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.13, 0.031]}>
        <circleGeometry args={[0.1, 48]} />
        <meshStandardMaterial map={tex} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.13, 0.034]}>
        <ringGeometry args={[0.1, 0.112, 48]} />
        <meshStandardMaterial color="#d8b77a" roughness={0.35} metalness={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.06, 0.012, 0]}>
          <sphereGeometry args={[0.018, 10, 8]} />
          <meshStandardMaterial color="#7a5434" roughness={0.6} />
        </mesh>
      ))}
      {/* a faint halo hints that the clock can be tapped */}
      <mesh ref={glow} position={[0, 0.13, 0.02]}>
        <circleGeometry args={[0.15, 40]} />
        <meshBasicMaterial color="#fff2c9" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
