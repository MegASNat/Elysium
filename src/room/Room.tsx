import { OrbitControls, Outlines, Sparkles, useGLTF, useTexture } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { RoomStyleId } from '../house/rooms'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { Steam } from './Steam'
import { THEMES, type RoomTheme } from './themes'

type V3 = [number, number, number]

/**
 * The room is a Blender scene (blender/scripts/build_rooms.py) exported as a Draco-compressed
 * GLB with all lighting baked in: Shell (floor, walls, window), Props (furniture) and Lamp.
 * Every surface shows its baked texture unlit, so it costs almost nothing to draw. Tapping the
 * lamp cross-fades to a second bake made with the lamp switched off.
 */
const DRACO = '/draco/'
const modelUrl = (style: RoomStyleId) => `/models/rooms/${style}.glb`
const offUrl = (style: RoomStyleId, part: 'shell' | 'props') => `/models/rooms/${style}-${part}-lamp-off.jpg`

/** Unlit material that shows the lamp-on bake, the lamp-off bake, or a blend of both. */
function bakedMaterial(source: THREE.Material, off: THREE.Texture) {
  const on = (source as THREE.MeshStandardMaterial).map
  const uniforms = { offMap: { value: off }, lampOff: { value: 0 } }
  const mat = new THREE.MeshBasicMaterial({ map: on })
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D offMap;\nuniform float lampOff;')
      .replace(
        '#include <map_fragment>',
        'diffuseColor *= mix(texture2D(map, vMapUv), texture2D(offMap, vMapUv), lampOff);',
      )
  }
  mat.customProgramCacheKey = () => 'baked-room'
  return { mat, uniforms }
}

function BakedRoom({ style, theme }: { style: RoomStyleId; theme: RoomTheme }) {
  const reduced = usePrefersReducedMotion()
  const { nodes } = useGLTF(modelUrl(style), DRACO)
  const [shellOff, propsOff] = useTexture([offUrl(style, 'shell'), offUrl(style, 'props')])
  const [lampOn, setLampOn] = useState(true)
  const [hover, setHover] = useState(false)

  const shell = nodes.Shell as THREE.Mesh
  const props = nodes.Props as THREE.Mesh
  const lamp = nodes.Lamp as THREE.Mesh

  const mats = useMemo(() => {
    for (const t of [shellOff, propsOff]) {
      t.flipY = false // glTF texture convention
      t.colorSpace = THREE.SRGBColorSpace
    }
    return { shell: bakedMaterial(shell.material as THREE.Material, shellOff), props: bakedMaterial(props.material as THREE.Material, propsOff) }
  }, [shell, props, shellOff, propsOff])

  useEffect(() => () => void [mats.shell.mat, mats.props.mat].forEach((m) => m.dispose()), [mats])
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : ''
    return () => void (document.body.style.cursor = '')
  }, [hover])

  // Gentle cross-fade between the two bakes (instant with reduced motion).
  useFrame((_, dt) => {
    const target = lampOn ? 0 : 1
    for (const { uniforms } of [mats.shell, mats.props]) {
      const u = uniforms.lampOff
      u.value = reduced ? target : THREE.MathUtils.damp(u.value, target, 3, dt)
    }
  })

  /** Keep each part's own placement from the GLB. */
  const at = (n: THREE.Object3D) => ({ position: n.position, quaternion: n.quaternion, scale: n.scale })
  const steam = Object.values(nodes).filter((n) => n.name.startsWith('steam'))
  const ink = theme.outline

  return (
    <group>
      <mesh {...at(shell)} geometry={shell.geometry} material={mats.shell.mat} />
      <mesh {...at(props)} geometry={props.geometry} material={mats.props.mat}>
        {ink && <Outlines thickness={ink.thickness} color={ink.color} angle={Math.PI} />}
      </mesh>
      <mesh
        {...at(lamp)}
        geometry={lamp.geometry}
        material={mats.props.mat}
        onClick={(e) => {
          e.stopPropagation()
          setLampOn((v) => !v)
        }}
        onPointerOver={() => setHover(true)}
        onPointerOut={() => setHover(false)}
      >
        {ink && <Outlines thickness={ink.thickness} color={ink.color} angle={Math.PI} />}
      </mesh>
      {theme.extras.steam &&
        !reduced &&
        steam.map((n) => <Steam key={n.name} position={n.position.toArray() as V3} />)}
    </group>
  )
}

const TARGET: V3 = [0, 1.25, -1.8]
const CAMERA_END: V3 = [0, 2.3, 4.6]
const CAMERA_START: V3 = [0.6, 3.3, 7.2]

/** On entering, the camera glides in from the doorway and settles (about 2.5 s). */
function CameraIntro() {
  const done = useRef(false)
  const start = useRef<number | null>(null)
  const from = useMemo(() => new THREE.Vector3(...CAMERA_START), [])
  const to = useMemo(() => new THREE.Vector3(...CAMERA_END), [])
  useFrame(({ camera, clock }) => {
    if (done.current) return
    if (start.current === null) start.current = clock.elapsedTime
    const k = Math.min(1, (clock.elapsedTime - start.current) / 2.5)
    const e = 1 - Math.pow(1 - k, 3) // ease-out cubic
    camera.position.lerpVectors(from, to, e)
    if (k >= 1) done.current = true
  })
  return null
}

export function Room({ style }: { style: RoomStyleId }) {
  const theme = THEMES[style]
  const reduced = usePrefersReducedMotion()

  return (
    <div className={`room room--${style}`} style={{ background: theme.backdrop }}>
      <Canvas
        className="room__canvas"
        camera={{ position: reduced ? CAMERA_END : CAMERA_START, fov: 45 }}
        dpr={[1, 1.5]}
        flat /* the bake is already tone-mapped in Blender (AgX) */
        gl={{ antialias: false, powerPreference: 'high-performance', alpha: true }}
      >
        <Suspense fallback={null}>
          <BakedRoom style={style} theme={theme} />
        </Suspense>
        {theme.extras.dust && !reduced && (
          <Sparkles count={70} scale={[2.2, 2.2, 2.6]} position={[0, 1.6, -2.6]} size={2.4} speed={0.12} color="#fff2c9" opacity={0.8} />
        )}
        {!reduced && <CameraIntro />}
        <OrbitControls
          target={TARGET}
          enablePan={false}
          enableDamping
          dampingFactor={0.05}
          rotateSpeed={0.5}
          zoomSpeed={0.6}
          minDistance={3}
          maxDistance={7}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.05}
          minAzimuthAngle={-Math.PI / 3.2}
          maxAzimuthAngle={Math.PI / 3.2}
        />
        {/* Light, shadows and AO are baked; only a soft glow and vignette are added live. */}
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={theme.glow} radius={0.6} />
          <Vignette offset={0.3} darkness={0.4} />
        </EffectComposer>
      </Canvas>
      {theme.extras.paperGrain && <div className="room__grain" aria-hidden="true" />}
    </div>
  )
}

// Fetch both styles in the background so switching is instant.
useGLTF.preload(modelUrl('sketch'), DRACO)
useGLTF.preload(modelUrl('cocoa'), DRACO)

export default Room
