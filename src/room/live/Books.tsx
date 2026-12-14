import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BOOK_COLORS, feelingById } from '../../checkin/feelings'
import type { Session } from '../../state/types'
import { FONT, HAND, paintTexture, useFontsReady } from './canvasText'
import { layoutFor, useLayout } from './layout'

// Every room's shelf has the same boards (the Cabin's is scaled up as a whole).
const ROWS = layoutFor('sketch').shelf.rows
const TOP_Y = layoutFor('sketch').shelf.topY

/**
 * One book on the shelf for every brave start. The spine shows the date and
 * the feeling (and her title, if she named it). Books are never removed.
 */
type Placed = { s: Session; x: number; y: number; w: number; h: number; color: string; lean: number }

function hash(str: string) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}

function layoutBooks(sessions: Session[]): { placed: Placed[]; hidden: number } {
  const brave = sessions.filter((s) => s.brave)
  const placed: Placed[] = []
  let row = 0
  let x = ROWS[0].x0
  for (const s of brave) {
    const r = hash(s.id)
    const w = 0.034 + r * 0.018
    const h = 0.24 + ((r * 7) % 1) * 0.1
    while (row < ROWS.length && x + w > ROWS[row].x1) {
      row++
      x = ROWS[row]?.x0 ?? 0
    }
    if (row >= ROWS.length) break
    const colors = BOOK_COLORS[s.feeling]
    placed.push({ s, x: x + w / 2, y: ROWS[row].y + h / 2, w, h, color: colors[Math.floor(r * colors.length)], lean: 0 })
    x += w + 0.004
  }
  return { placed, hidden: brave.length - placed.length }
}

function spineTexture(p: Placed) {
  const date = new Date(p.s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const label = p.s.bookTitle || `${date} · ${feelingById(p.s.feeling).label.toLowerCase()}`
  return paintTexture(64, 320, (ctx) => {
    ctx.fillStyle = p.color
    ctx.fillRect(0, 0, 64, 320)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(0, 0, 10, 320)
    ctx.fillStyle = '#e8cf8a'
    ctx.fillRect(0, 22, 64, 5)
    ctx.fillRect(0, 293, 64, 5)
    ctx.save()
    ctx.translate(36, 160)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = '#fffaf0'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let size = 26
    ctx.font = `700 ${size}px ${FONT}`
    while (ctx.measureText(label).width > 250 && size > 14) ctx.font = `700 ${(size -= 1)}px ${FONT}`
    ctx.fillText(label, 0, 0)
    ctx.restore()
  })
}

function Book({
  p,
  fresh,
  selected,
  onPick,
  onHover,
}: {
  p: Placed
  fresh: boolean
  selected: boolean
  onPick?: () => void
  onHover?: (on: boolean) => void
}) {
  const ref = useRef<THREE.Group>(null)
  const grow = useRef(fresh ? 0 : 1)
  const [hover, setHover] = useState(false)
  const fonts = useFontsReady()
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.75 })
    const pages = new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.9 })
    const spine = new THREE.MeshStandardMaterial({ map: spineTexture(p), roughness: 0.7 })
    // box faces: +x, -x, +y, -y, +z (spine, facing the room), -z
    return [side, side, pages, pages, spine, side]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, fonts])
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    if (grow.current < 1) {
      grow.current = Math.min(1, grow.current + dt * 0.8)
      const e = 1 - Math.pow(1 - grow.current, 3)
      g.scale.set(1, e, 1)
      g.position.y = p.y - (p.h / 2) * (1 - e)
    }
    // A picked book slides out towards her; a hovered one peeks out a little.
    const out = selected ? 0.16 : hover && onPick ? 0.05 : 0
    g.position.z = THREE.MathUtils.damp(g.position.z, 0.02 + out, 8, dt)
  })
  return (
    <group ref={ref} position={[p.x, p.y, 0.02]} scale={[1, fresh ? 0.001 : 1, 1]}>
      <mesh
        material={mats}
        castShadow
        onClick={
          onPick &&
          ((e) => {
            e.stopPropagation()
            onPick()
          })
        }
        onPointerOver={
          onPick &&
          ((e) => {
            e.stopPropagation()
            setHover(true)
            onHover?.(true)
          })
        }
        onPointerOut={
          onPick &&
          (() => {
            setHover(false)
            onHover?.(false)
          })
        }
      >
        <boxGeometry args={[p.w, p.h, 0.21]} />
      </mesh>
    </group>
  )
}

/** A little hand-lettered ribbon on top of the shelf: "14 brave starts", with doodled stars. */
function CountPlaque({ count }: { count: number }) {
  const fonts = useFontsReady()
  const tex = useMemo(
    () =>
      paintTexture(640, 200, (ctx) => {
        const ink = '#4a3628'
        // ribbon with notched tails
        const ribbon = (x0: number, x1: number, y0: number, y1: number, notch: number) => {
          ctx.beginPath()
          ctx.moveTo(x0, y0)
          ctx.lineTo(x1, y0)
          ctx.lineTo(x1 - notch, (y0 + y1) / 2)
          ctx.lineTo(x1, y1)
          ctx.lineTo(x0, y1)
          ctx.lineTo(x0 + notch, (y0 + y1) / 2)
          ctx.closePath()
        }
        ctx.lineJoin = 'round'
        ctx.lineWidth = 5
        ctx.strokeStyle = ink
        ctx.fillStyle = '#c0634a'
        ribbon(14, 160, 70, 160, 28)
        ctx.fill()
        ctx.stroke()
        ribbon(626, 480, 70, 160, -28)
        ctx.fill()
        ctx.stroke()
        // main band, gently arched
        ctx.beginPath()
        ctx.moveTo(90, 40)
        ctx.quadraticCurveTo(320, 14, 550, 40)
        ctx.lineTo(550, 140)
        ctx.quadraticCurveTo(320, 114, 90, 140)
        ctx.closePath()
        ctx.fillStyle = '#fbf4e6'
        ctx.fill()
        ctx.stroke()
        // doodled stars
        const star = (cx: number, cy: number, r: number, fill: string) => {
          ctx.beginPath()
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2
            const rr = i % 2 ? r * 0.45 : r
            ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
          }
          ctx.closePath()
          ctx.fillStyle = fill
          ctx.fill()
          ctx.lineWidth = 3
          ctx.stroke()
        }
        star(128, 86, 20, '#f2c14e')
        star(512, 86, 20, '#f2c14e')
        star(150, 120, 9, '#f6dfd3')
        star(490, 120, 9, '#f6dfd3')
        ctx.fillStyle = ink
        const label = `${count} brave start${count === 1 ? '' : 's'}`
        // Shrink the hand lettering until it sits clear of the two stars.
        let size = 72
        do ctx.font = `700 ${size--}px ${HAND}`
        while (size > 40 && ctx.measureText(label).width > 320)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, 320, 82)
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, fonts],
  )
  return (
    <mesh position={[0, TOP_Y + 0.13, 0.06]} rotation={[-0.12, 0, 0]}>
      <planeGeometry args={[0.72, 0.225]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  )
}

/**
 * The books on her shelf. Tapping the shelf brings it to the middle of the screen
 * (`onShelf`); there, each book can be tapped to take it out (`onBook`).
 */
export function Books({
  sessions,
  freshId,
  shelfView = false,
  selectedId,
  onShelf,
  onBook,
}: {
  sessions: Session[]
  freshId?: string
  shelfView?: boolean
  selectedId?: string | null
  onShelf?: () => void
  onBook?: (id: string | null) => void
}) {
  const { placed } = useMemo(() => layoutBooks(sessions), [sessions])
  const count = sessions.filter((s) => s.brave).length
  const { shelf } = useLayout()
  const [hover, setHover] = useState(false)
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : ''
    return () => void (document.body.style.cursor = '')
  }, [hover])
  useEffect(() => setHover(false), [shelfView])
  return (
    <group position={shelf.pos} rotation={[0, shelf.rotY, 0]} scale={shelf.scale}>
      {placed.map((p) => (
        <Book
          key={p.s.id}
          p={p}
          fresh={p.s.id === freshId}
          selected={p.s.id === selectedId}
          onPick={shelfView && onBook ? () => onBook(p.s.id === selectedId ? null : p.s.id) : undefined}
          onHover={setHover}
        />
      ))}
      <CountPlaque count={count} />
      {/* An invisible box over the whole shelf: tap it to bring the shelf to the middle. */}
      {!shelfView && onShelf && (
        <mesh
          position={[0, TOP_Y / 2, 0]}
          onClick={(e) => {
            e.stopPropagation()
            onShelf()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
          }}
          onPointerOut={() => setHover(false)}
        >
          <boxGeometry args={[0.95, TOP_Y + 0.1, 0.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}
