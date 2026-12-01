import { useEffect, useRef } from 'react'
import { startGalaxy } from './galaxy.ts'
import SignupRocket from './SignupRocket.tsx'
import './App.css'

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startGalaxy(canvas)
  }, [])

  return (
    <main className="space">
      <canvas ref={canvasRef} className="space-canvas" aria-hidden="true" />
      <header className="space-copy">
        <p className="kicker">testvite</p>
        <h1>Galaxy</h1>
        <p className="lede">Asteroids drift through a spiral of violet and cyan.</p>
      </header>
      <SignupRocket />
    </main>
  )
}

export default App
