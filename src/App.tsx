import { useCallback, useEffect, useRef, useState } from 'react'
import { startGalaxy } from './galaxy.ts'
import { supabase } from './supabase.ts'
import SignupRocket from './SignupRocket.tsx'
import Smoke from './Smoke.tsx'
import Community from './pages/Community.tsx'
import './App.css'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [booting, setBooting] = useState(supabase !== null)
  const [view, setView] = useState<'home' | 'community'>('home')
  const [smoke, setSmoke] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startGalaxy(canvas)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      if (data.session) setView('community')
      setBooting(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setSmoke(false)
        setView('home')
      }
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const enterCommunity = useCallback(() => setSmoke(true), [])
  const finishSmoke = useCallback(() => {
    setSmoke(false)
    setView('community')
  }, [])

  const showHome = !booting && view === 'home'

  return (
    <main className="space">
      <canvas ref={canvasRef} className="space-canvas" aria-hidden="true" />
      {showHome && (
        <header className="space-copy">
          <h1>Careers IT</h1>
          <p className="lede">this is a student project done by software engineering students</p>
        </header>
      )}
      {showHome && <SignupRocket onSignedIn={enterCommunity} hidden={smoke} />}
      {smoke && <Smoke onDone={finishSmoke} />}
      {!booting && view === 'community' && !smoke && <Community onHome={() => setView('home')} />}
    </main>
  )
}

export default App
