import { OrbitControls, Sparkles } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useMemo, type ReactNode } from 'react'
import type { RoomStyleId } from '../house/rooms'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { Armchair, BookStack, Bookshelf, Chair, CocoaTreats, Desk, FairyLights, FloorLamp, InkAndPapers, Mug, Plant, Rug } from './Furniture'
import { ROOM_RADIUS, RoomShell, WALL_HEIGHT } from './Shell'
import { ThemeContext, useRoomTheme, type ThemeCtx } from './ThemeContext'
import { THEMES } from './themes'
import { toonGradient } from './textures'
import { inkMaterial } from './inkMaterial'

type V3 = [number, number, number]

/** Rotation (around Y) that makes an object at (x, z) face the room's centre. */
const faceCenter = (x: number, z: number): V3 => [0, Math.atan2(-x, -z), 0]

function Scene() {
  return (
    <>
      <RoomShell />
      <Rug position={[0, 0, -1.4]} />
      <Desk position={[0, 0, -3.35]} />
      <Chair position={[0.15, 0, -2.55]} rotation={[0, Math.PI + 0.15, 0]} />
      <Bookshelf position={[3.0, 0, -2.55]} rotation={faceCenter(3.0, -2.55)} />
      <FloorLamp position={[-2.75, 0, -2.55]} />
      <Plant position={[-1.55, 0, -3.45]} scale={1.3} />
      <DeskTop />
      <SideCorner />
    </>
  )
}

/** What sits on the desk depends on the style. */
function DeskTop() {
  const reduced = usePrefersReducedMotion()
  return (
    <ThemeConsumer>
      {(t) => (
        <group position={[0, 0.82, -3.35]}>
          <BookStack position={[0.7, 0, -0.1]} rotation={[0, 0.2, 0]} count={4} />
          <Mug position={[0.3, 0, 0.18]} colorIndex={0} steam={!reduced} />
          {t.extras.inkAndPapers && <InkAndPapers position={[-0.35, 0, 0.05]} />}
          {t.extras.cocoaTreats && (
            <>
              <CocoaTreats position={[-0.45, 0, 0.05]} />
              <Mug position={[-0.05, 0, 0.2]} colorIndex={1} steam={!reduced} />
            </>
          )}
        </group>
      )}
    </ThemeConsumer>
  )
}

/** Left-front corner: an armchair for the cozy style, a reading pile for the sketch style. */
function SideCorner() {
  return (
    <ThemeConsumer>
      {(t) =>
        t.extras.armchair ? (
          <Armchair position={[-2.4, 0, -0.9]} rotation={faceCenter(-2.4, -0.9)} />
        ) : (
          <group position={[-2.3, 0, -1.0]} rotation={faceCenter(-2.3, -1.0)}>
            <BookStack position={[0, 0, 0]} count={6} />
            <Mug position={[0.35, 0, 0.2]} colorIndex={1} steam={false} />
          </group>
        )
      }
    </ThemeConsumer>
  )
}

function ThemeConsumer({ children }: { children: (t: ThemeCtx) => ReactNode }) {
  return <>{children(useRoomTheme())}</>
}

export function Room({ style }: { style: RoomStyleId }) {
  const theme = THEMES[style]
  const reduced = usePrefersReducedMotion()
  const ctx = useMemo(
    () => ({ ...theme, gradient: toonGradient(theme.toneSteps), ink: inkMaterial(theme.outline.color, theme.outline.thickness) }),
    [theme],
  )

  return (
    <div className={`room room--${style}`} style={{ background: theme.backdrop }}>
      <Canvas
        className="room__canvas"
        camera={{ position: [0, 2.3, 4.6], fov: 50 }}
        dpr={[1, 2]}
        gl={{ antialias: true }}
      >
        <ThemeContext.Provider value={ctx}>
          <ambientLight intensity={theme.ambient} />
          {/* "sunlight" from the window */}
          <directionalLight position={[0.5, 4, -6]} intensity={1.4} color={theme.sunColor} />
          <directionalLight position={[2, 5, 4]} intensity={0.9} />
          <Scene />
          {theme.extras.fairyLights && <FairyLights radius={ROOM_RADIUS} height={WALL_HEIGHT - 0.15} />}
          {theme.extras.dust && !reduced && (
            <Sparkles count={60} scale={[3, 2.4, 3]} position={[0, 1.8, -2.2]} size={2.2} speed={0.15} color="#fff2c9" opacity={0.7} />
          )}
          <OrbitControls
            target={[0, 1.25, -1.8]}
            enablePan={false}
            enableDamping
            dampingFactor={0.06}
            minDistance={3}
            maxDistance={7}
            minPolarAngle={Math.PI / 4}
            maxPolarAngle={Math.PI / 2.05}
            minAzimuthAngle={-Math.PI / 3.2}
            maxAzimuthAngle={Math.PI / 3.2}
            autoRotate={!reduced}
            autoRotateSpeed={0.25}
          />
        </ThemeContext.Provider>
      </Canvas>
      {theme.extras.paperGrain && <div className="room__grain" aria-hidden="true" />}
    </div>
  )
}

export default Room
