import { useState } from 'react'
import { clearAllData, updateProfile, useElysium } from '../state/store'

/**
 * Sign up on the first visit (username + password), sign in on later visits.
 * v3 keeps the account on this device only: the password is stored as a salted
 * SHA-256 hash in localStorage, never as text. Real cross-device accounts need a
 * backend (see docs/PRD.md, Version 3).
 */
const UNLOCK_KEY = 'elysium.unlocked'

async function hash(username: string, password: string) {
  const data = new TextEncoder().encode(`elysium:${username.trim().toLowerCase()}:${password}`)
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function isUnlocked() {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === '1'
  } catch {
    return false
  }
}

function unlock() {
  try {
    sessionStorage.setItem(UNLOCK_KEY, '1')
  } catch {
    /* private mode: stays unlocked for this page only */
  }
}

export function Account({ onDone }: { onDone: () => void }) {
  const { profile } = useElysium()
  const signingUp = !profile.username
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (signingUp) {
      if (username.trim().length < 2) return setError('Pick a username with at least 2 letters.')
      if (password.length < 6) return setError('Use at least 6 characters for your password.')
      if (password !== confirm) return setError('The two passwords don’t match.')
      setBusy(true)
      updateProfile({ username: username.trim(), passHash: await hash(username, password) })
    } else {
      setBusy(true)
      if ((await hash(profile.username!, password)) !== profile.passHash) {
        setBusy(false)
        return setError('That password doesn’t match. Try again.')
      }
    }
    unlock()
    onDone()
  }

  return (
    <section className="card">
      <form className="step" onSubmit={submit}>
        <p className="eyebrow">Elysium</p>
        {signingUp ? (
          <>
            <h1>Welcome. Let’s make your space.</h1>
            <p className="muted">Create a username and password. Everything stays private on this device.</p>
            <label className="field">
              <span>Username</span>
              <input className="input" autoComplete="username" value={username} maxLength={30} onChange={(e) => setUsername(e.target.value)} />
            </label>
          </>
        ) : (
          <>
            <h1>Welcome back, {profile.username}.</h1>
            <p className="muted">Enter your password to open your space.</p>
            <input type="text" autoComplete="username" value={profile.username} readOnly hidden />
          </>
        )}
        <label className="field">
          <span>Password</span>
          <input
            className="input"
            type="password"
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {signingUp && (
          <label className="field">
            <span>Type it again</span>
            <input className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {signingUp ? 'Create my space' : 'Sign in'}
        </button>
        {!signingUp &&
          (forgot ? (
            <p className="small muted">
              Your password can’t be recovered because nothing is stored online.{' '}
              <button type="button" className="link-quiet link-quiet--danger" onClick={() => clearAllData()}>
                Erase this space and start fresh
              </button>
            </p>
          ) : (
            <button type="button" className="link-quiet" onClick={() => setForgot(true)}>
              Forgot your password?
            </button>
          ))}
      </form>
    </section>
  )
}
