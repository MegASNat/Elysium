import { createContext, useContext } from 'react'
import type * as THREE from 'three'
import type { RoomTheme } from './themes'

export type ThemeCtx = RoomTheme & {
  gradient: THREE.DataTexture
  ink: THREE.ShaderMaterial
  /** Shared surface textures, built once per style. */
  tex: { wood: THREE.Texture; woodDark: THREE.Texture; floor: THREE.Texture; wall: THREE.Texture }
}
export const ThemeContext = createContext<ThemeCtx | null>(null)

export function useRoomTheme(): ThemeCtx {
  const t = useContext(ThemeContext)
  if (!t) throw new Error('useRoomTheme must be used inside <ThemeContext.Provider>')
  return t
}
