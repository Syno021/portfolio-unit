import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import rocketUrl from './assets/rocket.png'
import { supabase } from './supabase.ts'
import './SignupRocket.css'

type Mode = 'sign-up' | 'sign-in'

const FLY_MS = 6800
const SPRITE_NOSE = -68

function wrapDegrees(degrees: number) {
  return ((((degrees + 180) % 360) + 360) % 360) - 180
}

function interpolate(before: number, start: number, end: number, after: number, t: number) {
  const startTangent = (end - before) / 2
  const endTangent = (after - start) / 2
  const quadratic = 3 * (end - start) - 2 * startTangent - endTangent
  const cubic = 2 * (start - end) + startTangent + endTangent
  return {
    position: start + t * (startTangent + t * (quadratic + t * cubic)),
    velocity: startTangent + t * (2 * quadratic + 3 * t * cubic),
  }
}

function flightSample(amount: number) {
  const width = window.innerWidth
  const height = window.innerHeight
  const size = width <= 720 ? 76 : 92
  const edge = width <= 720 ? 12 : 22
  const dock = {
    x: width - edge - size,
    y: height - (width <= 720 ? 12 : 16) - size,
  }
  const pad = 24
  const spanX = Math.max(1, width - pad * 2 - size)
  const spanY = Math.max(1, height - pad * 2 - size)
  const at = (x: number, y: number) => ({ x: pad + x * spanX, y: pad + y * spanY })
  const points = [
    { x: -size - 40, y: height * 0.62 },
    at(0.04, 0.5),
    at(0.12, 0.12),
    at(0.48, 0.02),
    at(0.9, 0.1),
    at(1, 0.42),
    at(0.86, 0.78),
    at(0.46, 0.96),
    at(0.06, 0.82),
    at(0.02, 0.4),
    at(0.34, 0.18),
    at(0.7, 0.36),
    at(0.58, 0.7),
    at(0.3, 0.55),
    dock,
  ]
  const segments = points.length - 1
  // Slow down into the dock while keeping a continuous speed at the start of the slowdown.
  const slowdown = Math.max(0, (amount - 0.8) / 0.2)
  const cursor = Math.min(1, (amount - 0.1 * slowdown ** 2) / 0.9) * segments
  const index = Math.min(segments - 1, Math.floor(cursor))
  const local = cursor - index
  const before = points[Math.max(0, index - 1)]
  const current = points[index]
  const next = points[index + 1]
  const after = points[Math.min(segments, index + 2)]
  const x = interpolate(before.x, current.x, next.x, after.x, local)
  const y = interpolate(before.y, current.y, next.y, after.y, local)
  return {
    x: x.position,
    y: y.position,
    angle: (Math.atan2(y.velocity, x.velocity) * 180) / Math.PI - SPRITE_NOSE,
  }
}

function SignupRocket({ onSignedIn, hidden = false }: { onSignedIn: () => void; hidden?: boolean }) {
  const titleId = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const prefersStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<'waiting' | 'flying' | 'settled'>(prefersStill ? 'settled' : 'waiting')
  const [flyerNode, setFlyerNode] = useState<HTMLImageElement | null>(null)
  const [showTip, setShowTip] = useState(prefersStill)
  const [mode, setMode] = useState<Mode>('sign-up')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sessionEmail, setSessionEmail] = useState<string | null>(null)

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSessionEmail(data.session?.user.email ?? null)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user.email ?? null)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!showTip) return
    const tipTimer = window.setTimeout(() => setShowTip(false), 3000)
    return () => window.clearTimeout(tipTimer)
  }, [showTip])

  useEffect(() => {
    if (prefersStill || !flyerNode) return

    let stopped = false
    let finished = false
    let frame = 0
    let rotation = -40
    let started = 0
    let previous = 0
    let announced = false

    const finish = () => {
      if (stopped) return
      finished = true
      stopped = true
      cancelAnimationFrame(frame)
      setPhase('settled')
      setShowTip(true)
    }

    const tick = (now: number) => {
      if (stopped) return
      if (window.innerWidth < 2 || window.innerHeight < 2) {
        frame = requestAnimationFrame(tick)
        return
      }
      if (!started) started = now
      const amount = Math.min(1, (now - started) / FLY_MS)
      const here = flightSample(amount)
      const settle = Math.max(0, (amount - 0.88) / 0.12)
      const target = wrapDegrees(here.angle) * (1 - settle * settle * (3 - 2 * settle))
      rotation = previous ? rotation + wrapDegrees(target - rotation) * (1 - Math.exp(-(now - previous) / 55)) : target
      previous = now
      flyerNode.style.transform = `translate3d(${here.x}px, ${here.y}px, 0) rotate(${rotation}deg)`
      const size = window.innerWidth <= 720 ? 76 : 92
      const onScreen =
        here.x + size > 8 &&
        here.y + size > 8 &&
        here.x < window.innerWidth - 8 &&
        here.y < window.innerHeight - 8
      if (!announced && onScreen) {
        announced = true
        setPhase('flying')
      }
      if (amount < 1) frame = requestAnimationFrame(tick)
      else finish()
    }

    frame = requestAnimationFrame(() => {
      if (stopped) return
      frame = requestAnimationFrame(tick)
    })

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      if (finished) return
      flyerNode.style.removeProperty('transform')
      setPhase('waiting')
    }
  }, [flyerNode, prefersStill])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const field = mode === 'sign-up' ? nameRef.current : emailRef.current
    field?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, mode])

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    setWorking(true)
    setError(null)
    setMessage(null)
    if (mode === 'sign-up') {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: name.trim() } },
      })
      setWorking(false)
      if (signUpError) {
        setError(signUpError.message)
        return
      }
      if (data.session) {
        setOpen(false)
        onSignedIn()
        return
      }
      setMessage('Check your email to confirm the account. Your profile can wait.')
      return
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    setWorking(false)
    if (signInError) {
      setError(signInError.message)
      return
    }
    setOpen(false)
    onSignedIn()
  }

  async function signOut() {
    if (!supabase) return
    setWorking(true)
    setError(null)
    const { error: signOutError } = await supabase.auth.signOut()
    setWorking(false)
    if (signOutError) setError(signOutError.message)
    else setMessage(null)
  }

  return (
    <div
      className={`rocket-dock${hidden ? ' is-hidden' : ''}${open ? ' is-open' : ''}${phase === 'flying' ? ' is-flying' : ''}${phase === 'settled' ? ' is-settled' : ''}`}
    >
      {open && (
        <section
          className="rocket-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
        >
          <p className="rocket-kicker">Careers IT</p>
          <h2 id={titleId}>{sessionEmail ? 'You are in' : mode === 'sign-up' ? 'Create account' : 'Sign in'}</h2>
          <a className="rocket-submit rocket-about" href="#about-careers-it">
            about careers IT
          </a>
          {sessionEmail ? (
            <div className="rocket-signed-in">
              <p>
                Signed in as <strong>{sessionEmail}</strong>
              </p>
              {error && <p className="rocket-error">{error}</p>}
              <button
                type="button"
                className="rocket-submit"
                onClick={() => {
                  setOpen(false)
                  onSignedIn()
                }}
              >
                Enter community
              </button>
              <button type="button" className="rocket-submit" onClick={signOut} disabled={working}>
                {working ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          ) : (
            <form onSubmit={onSubmit}>
              <p className="rocket-note">
                {mode === 'sign-up'
                  ? 'Just the basics. The rest of the profile can wait.'
                  : 'Use the email and password you signed up with.'}
              </p>
              {mode === 'sign-up' && (
                <label>
                  Name
                  <input
                    ref={nameRef}
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </label>
              )}
              <label>
                Email
                <input
                  ref={emailRef}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              {error && <p className="rocket-error">{error}</p>}
              {message && <p className="rocket-ok">{message}</p>}
              <button type="submit" className="rocket-submit" disabled={working}>
                {working ? 'Sending…' : mode === 'sign-up' ? 'Sign up' : 'Sign in'}
              </button>
              <button
                type="button"
                className="rocket-switch"
                onClick={() => {
                  setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up')
                  setError(null)
                  setMessage(null)
                }}
              >
                {mode === 'sign-up' ? 'Already have an account? Sign in' : 'Need an account? Sign up'}
              </button>
            </form>
          )}
        </section>
      )}
      <div className="rocket-fly">
        {showTip && !open && (
          <span className="rocket-tip" role="status">
            click me
          </span>
        )}
        <button
          type="button"
          className="rocket-button"
          aria-expanded={open}
          aria-label={open ? 'Close sign up' : 'Open sign up'}
          onClick={() => {
            if (phase === 'flying') return
            setShowTip(false)
            setOpen((value) => !value)
          }}
        >
          <img src={rocketUrl} alt="" draggable={false} />
        </button>
      </div>
      {!hidden && phase !== 'settled' &&
        createPortal(
          <img
            ref={setFlyerNode}
            className="rocket-flyer"
            src={rocketUrl}
            alt=""
            draggable={false}
          />,
          document.body,
        )}
    </div>
  )
}

export default SignupRocket
