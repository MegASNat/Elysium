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
        const ink = '#4a3340'
        const accent = '#a8553f'
        // a soft warm-glass pill, like the cards in the interface
        const pill = (x: number, y: number, w: number, h: number) => {
          const r = h / 2
          ctx.beginPath()
          ctx.moveTo(x + r, y)
          ctx.arcTo(x + w, y, x + w, y + h, r)
          ctx.arcTo(x + w, y + h, x, y + h, r)
          ctx.arcTo(x, y + h, x, y, r)
          ctx.arcTo(x, y, x + w, y, r)
          ctx.closePath()
        }
        ctx.shadowColor = 'rgba(120, 60, 70, 0.25)'
        ctx.shadowBlur = 18
        ctx.shadowOffsetY = 6
        pill(30, 30, 580, 132)
        const g = ctx.createLinearGradient(0, 30, 0, 162)
        g.addColorStop(0, 'rgba(255, 250, 246, 0.96)')
        g.addColorStop(1, 'rgba(251, 231, 223, 0.96)')
        ctx.fillStyle = g
        ctx.fill()
        ctx.shadowColor = 'transparent'
        ctx.lineWidth = 3
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)'
        ctx.stroke()
        // a little open book
        ctx.save()
        ctx.translate(108, 96)
        ctx.strokeStyle = accent
        ctx.lineWidth = 6
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(0, -24)
        ctx.quadraticCurveTo(-18, -32, -36, -26)
        ctx.lineTo(-36, 24)
        ctx.quadraticCurveTo(-18, 18, 0, 26)
        ctx.quadraticCurveTo(18, 18, 36, 24)
        ctx.lineTo(36, -26)
        ctx.quadraticCurveTo(18, -32, 0, -24)
        ctx.lineTo(0, 26)
        ctx.stroke()
        ctx.restore()
        ctx.fillStyle = ink
        const label = `${count} brave start${count === 1 ? '' : 's'}`
        // Shrink the lettering until it fits beside the book.
        let size = 64
        do ctx.font = `700 ${size--}px ${HAND}`
        while (size > 36 && ctx.measureText(label).width > 400)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, 362, 98)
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
