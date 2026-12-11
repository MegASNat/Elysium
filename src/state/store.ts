import { useSyncExternalStore } from 'react'
import type { Profile, Session } from './types'

/**
 * All of Elysium's saved data, kept only in this browser (localStorage).
 * Nothing is sent anywhere. Components read it with useElysium() and change
 * it with the functions below; every change is saved immediately.
 */
const PROFILE_KEY = 'elysium.profile.v1'
const SESSIONS_KEY = 'elysium.sessions.v1'

export const DEFAULT_PROFILE: Profile = {
  setupDone: false,
  palette: 'original',
  tree: 'olive',
  companion: 'cat',
  style: 'sketch',
  weather: 'clouds',
  music: true,
  timerMinutes: 25,
  muteEncouragement: false,
  exams: [],
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch {
    return fallback
  }
}

function readList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}

type State = { profile: Profile; sessions: Session[] }
let state: State = { profile: read(PROFILE_KEY, DEFAULT_PROFILE), sessions: readList<Session>(SESSIONS_KEY) }
const listeners = new Set<() => void>()

function commit(next: State) {
  state = next
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile))
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(state.sessions))
  } catch {
    /* storage full or disabled: keep working in memory */
  }
  listeners.forEach((l) => l())
}

export function useElysium(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export const getState = () => state

export function updateProfile(patch: Partial<Profile>) {
  commit({ ...state, profile: { ...state.profile, ...patch } })
}

export function addSession(s: Session) {
  commit({ ...state, sessions: [...state.sessions, s] })
}

export function updateSession(id: string, patch: Partial<Session>) {
  commit({ ...state, sessions: state.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
}

export function replaceSessions(sessions: Session[]) {
  commit({ ...state, sessions })
}

export function clearAllData() {
  try {
    localStorage.removeItem(PROFILE_KEY)
    localStorage.removeItem(SESSIONS_KEY)
  } catch {
    /* ignore */
  }
  commit({ profile: { ...DEFAULT_PROFILE }, sessions: [] })
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
