import { useEffect, useRef } from 'react'
import rocketUrl from './assets/rocket.png'

type SmokeProps = {
  onDone: () => void
}

const LIFE = 2800
const SPRITE_NOSE = -68

export default function Smoke({ onDone }: SmokeProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const rocketRef = useRef<HTMLImageElement>(null)
    const doneRef = useRef(onDone)

  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      const timer = window.setTimeout(() => doneRef.current(), 180)
      return () => window.clearTimeout(timer)
    }

    const puffs = Array.from({ length: 56 }, (_, index) => ({
      angle: Math.random() * Math.PI * 2,
      drift: 0.35 + Math.random() * 0.9,
      size: 0.08 + Math.random() * 0.22,
      lag: Math.random() * 0.18,
      tint: index % 4,
    }))
    const started = performance.now()
    let frame = 0
    let finished = false
    let aim = -120

    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(window.innerWidth * ratio)
      canvas.height = Math.floor(window.innerHeight * ratio)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const tick = (now: number) => {
      fit()
      const width = window.innerWidth
      const height = window.innerHeight
      const amount = Math.min(1, (now - started) / LIFE)
      context.clearRect(0, 0, width, height)
      const originX = width - (width < 720 ? 50 : 68)
      const originY = height - (width < 720 ? 50 : 64)
      const reach = Math.hypot(width, height)
      for (const puff of puffs) {
        const local = Math.max(0, Math.min(1, (amount - puff.lag) / (1 - puff.lag)))
        const travel = local * puff.drift
        const x = originX + Math.cos(puff.angle) * travel * reach
        const y = originY + Math.sin(puff.angle) * travel * reach * 0.92
        const radius = (30 + puff.size * reach) * Math.max(0.08, local)
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius)
        const alpha = Math.sin(Math.min(1, local) * Math.PI) * 0.42
        const color =
          puff.tint === 0 ? '192, 132, 252' : puff.tint === 1 ? '71, 191, 255' : puff.tint === 2 ? '238, 230, 255' : '170, 59, 255'
        gradient.addColorStop(0, `rgba(${color}, ${alpha})`)
        gradient.addColorStop(1, `rgba(${color}, 0)`)
        context.fillStyle = gradient
        context.beginPath()
        context.arc(x, y, radius, 0, Math.PI * 2)
        context.fill()
      }
      context.fillStyle = `rgba(16, 14, 22, ${Math.max(0, (amount - 0.45) / 0.55) * 0.94})`
      context.fillRect(0, 0, width, height)
      const rocket = rocketRef.current
      if (rocket) {
        const size = width < 720 ? 76 : 92
        const edge = width < 720 ? 12 : 22
        const startX = width - edge - size
        const startY = height - (width < 720 ? 12 : 16) - size
        const endX = edge
        const endY = edge
        const travel = amount * amount * (3 - 2 * amount)
        const remain = 1 - travel
        const bendX = width * 0.46
        const bendY = height * 0.12
        const x = remain * remain * startX + 2 * remain * travel * bendX + travel * travel * endX
        const y = remain * remain * startY + 2 * remain * travel * bendY + travel * travel * endY
        const nextTravel = Math.min(1, travel + 0.045)
        const nextRemain = 1 - nextTravel
        const nextX = nextRemain * nextRemain * startX + 2 * nextRemain * nextTravel * bendX + nextTravel * nextTravel * endX
        const nextY = nextRemain * nextRemain * startY + 2 * nextRemain * nextTravel * bendY + nextTravel * nextTravel * endY
        if (nextX !== x || nextY !== y) aim = (Math.atan2(nextY - y, nextX - x) * 180) / Math.PI - SPRITE_NOSE
        const wobble = Math.sin(amount * Math.PI * 5) * 7
        rocket.style.left = `${x}px`
        rocket.style.top = `${y}px`
        rocket.style.transform = `rotate(${aim + wobble}deg)`
      }
      if (amount < 1) {
        frame = requestAnimationFrame(tick)
        return
      }
      if (!finished) {
        finished = true
        doneRef.current()
      }
    }

    fit()
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="smoke-screen" aria-hidden="true" />
      <img ref={rocketRef} className="smoke-rocket" src={rocketUrl} alt="" draggable={false} />
    </>
  )
}
