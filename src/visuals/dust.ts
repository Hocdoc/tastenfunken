import type { Palette } from '../color'

interface Mote {
  /** Bestimmt nur die Farbe */
  note: number
  x: number
  y: number
  vx: number
  vy: number
  /** Gemeinsam für einen Anschlag, so wirbelt dessen Staub als zusammenhängende Schwade. */
  swirl: number
  age: number
  life: number
  size: number
  twinkle: number
}

interface Wisp {
  note: number
  points: { x: number; y: number }[]
  vx: number
  vy: number
  swirl: number
  age: number
  life: number
}

const MAX_MOTES = 2600
const MAX_WISPS = 60
const WISP_POINTS = 18

/** Glühender Staub, der in Wirbeln aufsteigt, dazu einzelne längere Lichtfäden. */
export class Dust {
  private motes: Mote[] = []
  private wisps: Wisp[] = []

  /** power: 0 bis 1, bestimmt Tempo und Höhe */
  emitMotes(palette: Palette, note: number, x: number, y: number, spread: number, count: number, power: number, unit: number): void {
    const swirl = note * 1.7 + Math.floor(Math.random() * 3)
    const free = MAX_MOTES - this.motes.length
    for (let i = 0; i < Math.min(count, free); i++) {
      const angle = (Math.random() - 0.5) * 2.1
      const speed = (60 + 520 * power * Math.random()) * unit
      this.motes.push({
        note: palette.vary(note),
        x: x + (Math.random() - 0.5) * spread,
        y,
        vx: Math.sin(angle) * speed,
        vy: -Math.cos(angle) * speed,
        swirl,
        age: 0,
        life: 0.8 + Math.random() ** 2 * 2.8,
        size: 0.8 + Math.random() ** 3 * 2.2,
        twinkle: Math.random() * Math.PI * 2,
      })
    }
  }

  emitWisps(palette: Palette, note: number, x: number, y: number, count: number, power: number, unit: number): void {
    for (let i = 0; i < count && this.wisps.length < MAX_WISPS; i++) {
      const angle = (Math.random() - 0.5) * 0.9
      const speed = (220 + 420 * power * (0.5 + 0.5 * Math.random())) * unit
      this.wisps.push({
        note: palette.vary(note, 0.4),
        points: [{ x, y }],
        vx: Math.sin(angle) * speed,
        vy: -Math.cos(angle) * speed,
        swirl: Math.random() * 10,
        age: 0,
        life: 0.9 + Math.random() * 1.1,
      })
    }
  }

  /** Bewegt und zeichnet alles. Erwartet additive Mischung. wind: seitliche Drift in Pixeln je Sekunde */
  draw(ctx: CanvasRenderingContext2D, palette: Palette, time: number, dt: number, unit: number, wind = 0): void {
    const settle = 1 - Math.exp(-dt * 3.2)
    for (const m of this.motes) {
      m.age += dt
      const left = 1 - m.age / m.life
      if (left <= 0) continue
      this.steer(m, m.x, m.y, time, settle, unit, 1)
      m.x += (m.vx + wind) * dt
      m.y += m.vy * dt
      const flicker = 0.65 + 0.35 * Math.sin(time * 6 + m.twinkle)
      const radius = m.size * 2.6 * (0.6 + 0.4 * left)
      ctx.globalAlpha = Math.min(1, left * 1.8) * flicker
      ctx.drawImage(palette.ember(m.note), m.x - radius, m.y - radius, radius * 2, radius * 2)
    }

    ctx.lineCap = 'round'
    for (const w of this.wisps) {
      w.age += dt
      const left = 1 - w.age / w.life
      if (left <= 0) continue
      const head = w.points[w.points.length - 1]!
      this.steer(w, head.x, head.y, time, settle * 0.5, unit, 1.6)
      w.points.push({ x: head.x + (w.vx + wind) * dt, y: head.y + w.vy * dt })
      if (w.points.length > WISP_POINTS) w.points.shift()
      ctx.strokeStyle = palette.color(w.note)
      for (let i = 1; i < w.points.length; i++) {
        const t = i / w.points.length
        ctx.globalAlpha = t * t * Math.min(1, left * 1.6)
        ctx.lineWidth = 0.6 + t * 2.6
        ctx.beginPath()
        ctx.moveTo(w.points[i - 1]!.x, w.points[i - 1]!.y)
        ctx.lineTo(w.points[i]!.x, w.points[i]!.y)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    this.motes = this.motes.filter((m) => m.age < m.life)
    this.wisps = this.wisps.filter((w) => w.age < w.life)
  }

  /**
   * Zieht die Geschwindigkeit zu einem Strömungsfeld aus zwei Wirbelgrößen hin. Es ist
   * divergenzfrei, deshalb bildet der Staub Locken, statt sich zu verklumpen.
   */
  private steer(
    p: { vx: number; vy: number; swirl: number },
    x: number,
    y: number,
    time: number,
    settle: number,
    unit: number,
    lift: number,
  ): void {
    const a = (x / unit) * 0.021 + p.swirl
    const b = (y / unit) * 0.021 + time * 0.5
    const c = (x / unit) * 0.058 - time * 0.7
    const d = (y / unit) * 0.058 + p.swirl
    const targetX = (Math.sin(a) * Math.cos(b) * 95 + Math.sin(c) * Math.cos(d) * 60) * unit
    const targetY = (-Math.cos(a) * Math.sin(b) * 95 - Math.cos(c) * Math.sin(d) * 60 - 46 * lift) * unit
    p.vx += (targetX - p.vx) * settle
    p.vy += (targetY - p.vy) * settle
  }
}
