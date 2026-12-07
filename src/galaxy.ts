const NIGHT = '#16171d'
const VOID = '#100e16'
const LAVENDER = '#eee6ff'
const PURPLE = '#aa3bff'
const PURPLE_SOFT = '#c084fc'
const PURPLE_MID = '#9135ff'
const PURPLE_DEEP = '#7e14ff'
const CYAN = '#47bfff'
const CYAN_DEEP = '#00c2ff'

const TILT = -0.42
const SQUASH = 0.56
const WIND = 6.4

type Rng = () => number

type Star = {
  nx: number
  ny: number
  z: number
  r: number
  phase: number
  color: string
  sparkle: boolean
}

type Spark = {
  angle: number
  radius: number
  size: number
  color: string
  alpha: number
}

type Knot = {
  angle: number
  radius: number
  size: number
  color: string
}

type RockStyle = {
  highlight: string
  body: string
  mid: string
  crater: string
  rim: string
}

type Rock = {
  nx: number
  ny: number
  depth: number
  bulk: number
  rot: number
  vrot: number
  vy: number
  bob: number
  speed: number
  radii: number[]
  craters: { x: number; y: number; r: number }[]
  style: RockStyle
  layer: 'behind' | 'front'
}

const STYLES: RockStyle[] = [
  {
    highlight: '#c4b6e4',
    body: '#6d568f',
    mid: '#3c2b58',
    crater: '#1a1228',
    rim: PURPLE_SOFT,
  },
  {
    highlight: '#b7dcea',
    body: '#3f6578',
    mid: '#234456',
    crater: '#10202a',
    rim: CYAN,
  },
  {
    highlight: '#d5d6e2',
    body: '#5e5c72',
    mid: '#333246',
    crater: '#16161f',
    rim: LAVENDER,
  },
  {
    highlight: '#d2b8f2',
    body: '#734a96',
    mid: '#42265f',
    crater: '#1c1028',
    rim: PURPLE,
  },
]

function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function starColor(rand: Rng) {
  const roll = rand()
  if (roll > 0.93) return CYAN
  if (roll > 0.84) return PURPLE_SOFT
  if (roll > 0.7) return LAVENDER
  return '#f3f4f6'
}

function createStars(rand: Rng): Star[] {
  const stars: Star[] = []
  for (let i = 0; i < 280; i++) {
    const z = rand() * rand()
    stars.push({
      nx: rand(),
      ny: rand(),
      z,
      r: 0.35 + z * 1.7,
      phase: rand() * Math.PI * 2,
      color: starColor(rand),
      sparkle: z > 0.72 && rand() > 0.62,
    })
  }
  return stars
}

function createGalaxy(rand: Rng) {
  const sparks: Spark[] = []
  const knots: Knot[] = []

  for (let i = 0; i < 420; i++) {
    const radius = Math.pow(rand(), 2.5) * 0.2
    sparks.push({
      angle: rand() * Math.PI * 2,
      radius,
      size: 1.1 + rand() * 1.5,
      color: rand() > 0.35 ? '#ffffff' : LAVENDER,
      alpha: 0.55 + rand() * 0.45,
    })
  }

  for (let i = 0; i < 1700; i++) {
    const arm = i % 2
    const radius = 0.04 + Math.pow(rand(), 0.78) * 0.96
    const scatter = (rand() + rand() + rand() - 1.5) * (0.1 + radius * 0.34)
    const roll = rand()
    let color = PURPLE_MID
    if (radius < 0.18) color = roll > 0.4 ? LAVENDER : '#ffffff'
    else if (radius > 0.62 && arm === 1 && roll > 0.28) color = roll > 0.62 ? CYAN : CYAN_DEEP
    else if (radius > 0.8 && roll > 0.45) color = CYAN
    else if (roll > 0.86) color = LAVENDER
    else if (radius < 0.48) color = roll > 0.5 ? PURPLE_SOFT : PURPLE
    else color = roll > 0.55 ? PURPLE_MID : PURPLE_DEEP

    const fade = radius > 0.74 ? Math.max(0, 1 - (radius - 0.74) / 0.28) : 1
    sparks.push({
      angle: arm * Math.PI + radius * WIND + scatter,
      radius,
      size: radius < 0.2 ? 1.3 + rand() * 1.2 : 0.7 + rand() * 1.15,
      color,
      alpha: (0.35 + rand() * 0.55) * fade,
    })
  }

  for (let i = 0; i < 700; i++) {
    const radius = Math.pow(rand(), 0.62) * 1.08
    const fade = radius > 0.7 ? Math.max(0, 1 - (radius - 0.7) / 0.4) : 1
    sparks.push({
      angle: rand() * Math.PI * 2,
      radius,
      size: 0.6 + rand() * 0.9,
      color: rand() > 0.78 ? CYAN : rand() > 0.4 ? PURPLE_DEEP : PURPLE_MID,
      alpha: (0.05 + rand() * 0.16) * fade,
    })
  }

  for (let arm = 0; arm < 2; arm++) {
    for (let k = 0; k < 8; k++) {
      const radius = 0.18 + k * 0.09
      const cyanArm = arm === 1 && k > 3
      knots.push({
        angle: arm * Math.PI + radius * WIND + (rand() - 0.5) * 0.25,
        radius,
        size: 14 + rand() * 22,
        color: cyanArm ? 'rgba(71, 191, 255, 0.45)' : 'rgba(192, 132, 252, 0.42)',
      })
    }
  }

  return { sparks, knots }
}

function lane(rand: Rng, kind: 'behind' | 'front' | 'chip') {
  if (kind === 'front') return 0.06 + rand() * 0.62
  return 0.04 + rand() * 0.9
}

function makeRock(rand: Rng, kind: 'behind' | 'front' | 'chip'): Rock {
  const depth =
    kind === 'behind' ? 0.2 + rand() * 0.28 : kind === 'chip' ? 0.32 + rand() * 0.45 : 0.58 + rand() * 0.42
  const verts = kind === 'chip' ? 5 + Math.floor(rand() * 2) : 7 + Math.floor(rand() * 4)
  const radii: number[] = []
  for (let i = 0; i < verts; i++) radii.push(0.68 + rand() * 0.46)

  const craters: Rock['craters'] = []
  const craterCount = kind === 'chip' ? 0 : 1 + Math.floor(rand() * 3)
  for (let i = 0; i < craterCount; i++) {
    const a = rand() * Math.PI * 2
    const d = rand() * 0.36
    craters.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: 0.07 + rand() * 0.1,
    })
  }

  return {
    nx: rand() * 1.15 - 0.05,
    ny: lane(rand, kind),
    depth,
    bulk: kind === 'chip' ? 0.16 + rand() * 0.18 : kind === 'behind' ? 0.55 + rand() * 0.35 : 0.7 + rand() * 0.55,
    rot: rand() * Math.PI * 2,
    vrot: (rand() - 0.5) * (kind === 'chip' ? 1.6 : 0.75),
    vy: (rand() - 0.5) * 0.02,
    bob: rand() * Math.PI * 2,
    speed: kind === 'chip' ? 1.55 : kind === 'front' ? 1.12 : 0.78,
    radii,
    craters,
    style: STYLES[Math.floor(rand() * STYLES.length)],
    layer: kind === 'behind' ? 'behind' : 'front',
  }
}

function createRocks(rand: Rng) {
  const rocks: Rock[] = []
  for (let i = 0; i < 6; i++) rocks.push(makeRock(rand, 'behind'))
  for (let i = 0; i < 6; i++) rocks.push(makeRock(rand, 'front'))
  for (let i = 0; i < 12; i++) rocks.push(makeRock(rand, 'chip'))
  return rocks
}

function stepRock(rock: Rock, dt: number, width: number, rand: Rng) {
  const pxPerSec = (34 + rock.depth * 210) * rock.speed
  rock.nx -= (pxPerSec * dt) / width
  rock.ny += rock.vy * dt
  rock.rot += rock.vrot * dt
  if (rock.nx < -0.2) {
    rock.nx = 1.14
    rock.ny = rock.layer === 'front' && rock.bulk > 0.95 ? 0.08 + rand() * 0.55 : 0.05 + rand() * 0.9
  }
}

function drawRock(
  ctx: CanvasRenderingContext2D,
  rock: Rock,
  width: number,
  height: number,
  cx: number,
  cy: number,
  pointerX: number,
  pointerY: number,
  time: number,
) {
  const scale = Math.min(1.35, Math.max(0.72, Math.min(width, height) / 860))
  const size = (20 + rock.depth * 78) * rock.bulk * scale
  const x = rock.nx * width + pointerX * rock.depth * 28
  const y =
    rock.ny * height +
    pointerY * rock.depth * 16 +
    Math.sin(time * 0.35 + rock.bob) * (3 + rock.depth * 9)
  const sx = size
  const sy = size * 0.88
  const cos = Math.cos(rock.rot)
  const sin = Math.sin(rock.rot)
  const toWorld = (lx: number, ly: number) => {
    const rx = lx * cos - ly * sin
    const ry = lx * sin + ly * cos
    return [x + rx * sx, y + ry * sy] as const
  }

  const path = new Path2D()
  rock.radii.forEach((rad, i) => {
    const a = (i / rock.radii.length) * Math.PI * 2
    const [px, py] = toWorld(Math.cos(a) * rad, Math.sin(a) * rad)
    if (i === 0) path.moveTo(px, py)
    else path.lineTo(px, py)
  })
  path.closePath()

  const dx = cx - x
  const dy = cy - y
  const len = Math.hypot(dx, dy) || 1
  const gradient = ctx.createRadialGradient(
    x + (dx / len) * size * 0.42,
    y + (dy / len) * size * 0.42,
    size * 0.08,
    x - (dx / len) * size * 0.5,
    y - (dy / len) * size * 0.5,
    size * 1.35,
  )
  gradient.addColorStop(0, rock.style.highlight)
  gradient.addColorStop(0.34, rock.style.body)
  gradient.addColorStop(0.72, rock.style.mid)
  gradient.addColorStop(1, rock.style.crater)

  ctx.save()
  ctx.globalAlpha = rock.layer === 'behind' ? 0.78 : 1
  ctx.fillStyle = gradient
  ctx.fill(path)

  ctx.save()
  ctx.clip(path)
  ctx.globalAlpha = rock.layer === 'behind' ? 0.22 : 0.34
  ctx.fillStyle = rock.style.crater
  ctx.beginPath()
  ctx.ellipse(
    x - (dx / len) * size * 0.28,
    y - (dy / len) * size * 0.28,
    size * 0.62,
    size * 0.42,
    rock.rot,
    0,
    Math.PI * 2,
  )
  ctx.fill()
  for (const crater of rock.craters) {
    const [px, py] = toWorld(crater.x, crater.y)
    ctx.beginPath()
    ctx.fillStyle = rock.style.crater
    ctx.globalAlpha = rock.layer === 'behind' ? 0.35 : 0.55
    ctx.arc(px, py, crater.r * size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  if (size > 28) {
    ctx.globalAlpha = rock.layer === 'behind' ? 0.28 : 0.42
    ctx.strokeStyle = rock.style.rim
    ctx.lineWidth = Math.max(1, size * 0.018)
    ctx.stroke(path)
  }
  ctx.restore()
}

let zoomGoal = 1
let wakeGalaxy: (() => void) | null = null

export function setGalaxyZoom(next: number) {
  zoomGoal = next
  wakeGalaxy?.()
}

export function startGalaxy(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) return () => {}

  const ctx = context
  const rand = mulberry32(0x7e14ff)
  const stars = createStars(rand)
  const { sparks, knots } = createGalaxy(rand)
  const rocks = createRocks(rand)
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

  let width = 0
  let height = 0
  let spin = 0.4
  let zoom = zoomGoal
  let raf = 0
  let last = performance.now()
  const pointer = { x: 0, y: 0 }
  const target = { x: 0, y: 0 }

  const resize = () => {
    const nextWidth = canvas.clientWidth
    const nextHeight = canvas.clientHeight
    if (nextWidth === 0 || nextHeight === 0) return false
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const bitmapWidth = Math.round(nextWidth * dpr)
    const bitmapHeight = Math.round(nextHeight * dpr)
    if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
      canvas.width = bitmapWidth
      canvas.height = bitmapHeight
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    width = nextWidth
    height = nextHeight
    return true
  }

  const drawBackground = () => {
    const sky = ctx.createLinearGradient(0, 0, 0, height)
    sky.addColorStop(0, '#12111a')
    sky.addColorStop(0.48, NIGHT)
    sky.addColorStop(1, VOID)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, width, height)
  }

  const drawClouds = (cx: number, cy: number) => {
    const reach = Math.min(width, height)
    const clouds = [
      { x: cx, y: cy, r: reach * 0.62, color: 'rgba(126, 20, 255, 0.20)' },
      { x: cx + reach * 0.16, y: cy - reach * 0.08, r: reach * 0.28, color: 'rgba(0, 194, 255, 0.10)' },
      { x: cx - reach * 0.2, y: cy + reach * 0.1, r: reach * 0.3, color: 'rgba(170, 59, 255, 0.13)' },
      { x: width * 0.12, y: height * 0.2, r: reach * 0.22, color: 'rgba(192, 132, 252, 0.06)' },
    ]
    for (const cloud of clouds) {
      const glow = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r)
      glow.addColorStop(0, cloud.color)
      glow.addColorStop(1, 'rgba(16, 14, 22, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(cloud.x - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2)
    }
  }

  const drawStars = (minZ: number, maxZ: number) => {
    for (const star of stars) {
      if (star.z < minZ || star.z >= maxZ) continue
      const x = star.nx * width + pointer.x * star.z * 26
      const y = star.ny * height + pointer.y * star.z * 16
      const twinkle = 0.55 + Math.sin(last * 0.002 + star.phase) * 0.45
      ctx.globalAlpha = (0.28 + star.z * 0.72) * twinkle
      ctx.fillStyle = star.color
      ctx.beginPath()
      ctx.arc(x, y, star.r, 0, Math.PI * 2)
      ctx.fill()
      if (star.sparkle) {
        ctx.globalAlpha = 0.45 * twinkle
        ctx.strokeStyle = star.color
        ctx.lineWidth = 1
        const arm = star.r * 4.2
        ctx.beginPath()
        ctx.moveTo(x - arm, y)
        ctx.lineTo(x + arm, y)
        ctx.moveTo(x, y - arm)
        ctx.lineTo(x, y + arm)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  }

  const drawGalaxy = (cx: number, cy: number) => {
    const maxR = Math.min(width, height) * 0.46
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(TILT)
    ctx.scale(1, SQUASH)
    ctx.rotate(spin)

    const disk = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR)
    disk.addColorStop(0, 'rgba(255, 255, 255, 0.92)')
    disk.addColorStop(0.045, 'rgba(238, 230, 255, 0.55)')
    disk.addColorStop(0.14, 'rgba(192, 132, 252, 0.28)')
    disk.addColorStop(0.32, 'rgba(170, 59, 255, 0.14)')
    disk.addColorStop(0.55, 'rgba(71, 191, 255, 0.05)')
    disk.addColorStop(1, 'rgba(71, 191, 255, 0)')
    ctx.fillStyle = disk
    ctx.beginPath()
    ctx.arc(0, 0, maxR, 0, Math.PI * 2)
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    for (const knot of knots) {
      const x = Math.cos(knot.angle) * knot.radius * maxR
      const y = Math.sin(knot.angle) * knot.radius * maxR
      const glow = ctx.createRadialGradient(x, y, 0, x, y, knot.size)
      glow.addColorStop(0, knot.color)
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x, y, knot.size, 0, Math.PI * 2)
      ctx.fill()
    }

    for (const spark of sparks) {
      const x = Math.cos(spark.angle) * spark.radius * maxR
      const y = Math.sin(spark.angle) * spark.radius * maxR
      ctx.globalAlpha = spark.alpha
      ctx.fillStyle = spark.color
      ctx.fillRect(x, y, spark.size, spark.size)
    }

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.075)
    core.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
    core.addColorStop(0.4, 'rgba(238, 230, 255, 0.75)')
    core.addColorStop(1, 'rgba(192, 132, 252, 0)')
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(0, 0, maxR * 0.075, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const drawVignette = () => {
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.28,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72,
    )
    vignette.addColorStop(0, 'rgba(16, 14, 22, 0)')
    vignette.addColorStop(1, 'rgba(16, 14, 22, 0.72)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, width, height)
  }

  const frame = (now: number) => {
    if (!resize()) {
      raf = requestAnimationFrame(frame)
      return
    }

    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!reduce.matches) {
      spin += dt * 0.045
      pointer.x += (target.x - pointer.x) * Math.min(1, dt * 2.4)
      pointer.y += (target.y - pointer.y) * Math.min(1, dt * 2.4)
      for (const star of stars) {
        star.nx -= ((1.5 + star.z * 14) * dt) / width
        if (star.nx < 0) star.nx += 1
      }
      for (const rock of rocks) stepRock(rock, dt, width, rand)
    }

    const zooming = Math.abs(zoomGoal - zoom) > 0.004
    if (reduce.matches) zoom = zoomGoal
    else if (zooming) zoom += (zoomGoal - zoom) * (1 - Math.exp(-dt * 0.42))

    const cx = width / 2 + pointer.x * 22
    const cy = height * 0.45 + pointer.y * 14

    drawBackground()
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(zoom, zoom)
    ctx.translate(-cx, -cy)
    drawClouds(cx, cy)
    drawStars(0, 0.5)
    for (const rock of rocks) {
      if (rock.layer === 'behind') drawRock(ctx, rock, width, height, cx, cy, pointer.x, pointer.y, now / 1000)
    }
    drawGalaxy(cx, cy)
    drawStars(0.5, 1.01)
    for (const rock of rocks) {
      if (rock.layer === 'front') drawRock(ctx, rock, width, height, cx, cy, pointer.x, pointer.y, now / 1000)
    }
    ctx.restore()
    drawVignette()

    const stillMoving = !reduce.matches || Math.abs(zoomGoal - zoom) > 0.004
    if (stillMoving) raf = requestAnimationFrame(frame)
    else raf = 0
  }

  const onPointer = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    target.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2
    target.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2
  }

  const onPointerLeave = () => {
    target.x = 0
    target.y = 0
  }

  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
      return
    }
    if (!reduce.matches && raf === 0) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  const wake = () => {
    if (raf === 0) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }

  window.addEventListener('pointermove', onPointer)
  canvas.addEventListener('pointerleave', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibility)
  wakeGalaxy = wake

  last = performance.now()
  raf = requestAnimationFrame(frame)

  return () => {
    cancelAnimationFrame(raf)
    if (wakeGalaxy === wake) wakeGalaxy = null
    window.removeEventListener('pointermove', onPointer)
    canvas.removeEventListener('pointerleave', onPointerLeave)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
