import { drawLight, type Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

const POINTS = 30

interface Bolt {
  voice: Voice
  light: number
}

/**
 * Eine Plasmakugel schwebt über den Tasten. Jeder klingende Ton zieht einen Lichtbogen zu
 * ihr, Akkorde verbinden sich zusätzlich untereinander.
 */
export class Plasma implements Visual {
  private bolts: Bolt[] = []
  private rings: { note: number; age: number; power: number }[] = []
  private readonly dust = new Dust()
  private energy = 0

  noteOn(voice: Voice, { layout, floor, detail, calm, palette }: Scene): void {
    this.bolts = this.bolts.filter((b) => b.voice.note !== voice.note)
    this.bolts.push({ voice, light: 1 })
    this.rings.push({ note: voice.note, age: 0, power: voice.velocity })
    const { center, width } = keyFor(layout, voice.note)
    this.dust.emitMotes(palette, voice.note, center, floor, width, (30 + 90 * voice.velocity) * detail * (calm ? 0.2 : 1), voice.velocity * 0.8, floor / 640)
  }

  draw({ ctx, time, dt, voices, layout, width, top, floor, palette, calm, detail }: Frame): void {
    const unit = Math.min(floor / 640, width / 700)
    const x = width / 2
    const y = top + (floor - top) * 0.36 + (calm ? 0 : Math.sin(time * 0.7) * 6 * unit)
    const level = Math.min(1, voices.reduce((sum, v) => sum + v.level, 0) * 0.3)
    this.energy += (level - this.energy) * (1 - Math.exp(-dt * 6))
    const radius = (52 + 16 * this.energy) * unit
    // Ruhig fließende statt zuckender Bögen, ohne Stroboskop-Effekt.
    const clock = time * (calm ? 0.6 : 2.6)

    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = ctx.lineJoin = 'round'
    drawLight(ctx, palette.glow(46), x - radius, y, radius * 5, 0.25 + 0.4 * this.energy)
    drawLight(ctx, palette.glow(84), x + radius, y, radius * 5, 0.25 + 0.4 * this.energy)

    for (const ring of this.rings) {
      ring.age += dt
      const t = ring.age / 1.5
      ctx.strokeStyle = palette.color(ring.note)
      ctx.globalAlpha = Math.max(0, 1 - t) ** 2 * (0.25 + 0.5 * ring.power)
      ctx.lineWidth = (1 - t) * 5 * unit + 0.5
      ctx.beginPath()
      ctx.arc(x, y, radius + t * (120 + 260 * ring.power) * unit, 0, Math.PI * 2)
      ctx.stroke()
    }
    this.rings = this.rings.filter((r) => r.age < 1.5)

    for (const bolt of this.bolts) {
      const { voice } = bolt
      const goal = voice.released === null ? 0.45 + 0.55 * voice.level : voice.ended === null ? voice.level * 0.55 : 0
      bolt.light += (goal - bolt.light) * (1 - Math.exp(-dt * (goal > bolt.light ? 20 : 5)))
      const from = keyFor(layout, voice.note).center
      const angle = Math.atan2(floor - y, from - x) + (jag(voice.note, clock * 0.3) - 0.5) * 0.5
      const toX = x + Math.cos(angle) * radius * 0.9
      const toY = y + Math.sin(angle) * radius * 0.9
      const strands = detail > 0.6 ? 3 : 2
      for (let i = 0; i < strands; i++) {
        const strength = bolt.light * (i ? 0.42 : 1)
        this.drawBolt(ctx, palette, voice.note + i * 9, from, floor, toX, toY, 46 * unit * (1 + i * 0.3), clock + i * 17, voice.note * 13 + i * 5, strength, unit)
      }
      drawLight(ctx, palette.glow(voice.note), toX, toY, radius * 0.9, bolt.light * 0.9)
    }
    this.bolts = this.bolts.filter((b) => b.light > 0.03 || b.voice.released === null)

    // Bögen zwischen benachbarten Tönen eines Akkords
    const held = this.bolts.filter((b) => b.light > 0.12).sort((a, b) => a.voice.note - b.voice.note)
    for (let i = 1; i < held.length; i++) {
      const [a, b] = [held[i - 1]!, held[i]!]
      const x1 = keyFor(layout, a.voice.note).center
      const x2 = keyFor(layout, b.voice.note).center
      const lift = Math.min(130 * unit, 18 * unit + (x2 - x1) * 0.45)
      this.drawBolt(ctx, palette, (a.voice.note + b.voice.note) / 2, x1, floor, x2, floor, 13 * unit, clock * 1.3, a.voice.note * 7 + i, Math.min(a.light, b.light) * 0.8, unit, lift)
    }

    this.drawBall(ctx, palette, x, y, radius, clock, detail)
    this.dust.draw(ctx, palette, time, dt, floor / 640)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Gezackter Bogen, außen farbig und innen weiß. lift: wölbt ihn nach oben */
  private drawBolt(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    note: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    spread: number,
    clock: number,
    seed: number,
    strength: number,
    unit: number,
    lift = 0,
  ): void {
    if (strength < 0.03) return
    const length = Math.hypot(x2 - x1, y2 - y1) || 1
    const [nx, ny] = [-(y2 - y1) / length, (x2 - x1) / length]
    const path = new Path2D()
    for (let i = 0; i <= POINTS; i++) {
      const t = i / POINTS
      const hull = Math.sin(Math.PI * t) ** 0.6
      const offset =
        ((jag(seed + Math.floor(t * 4), clock, t * 4) - 0.5) * 1.8 + (jag(seed + 40 + Math.floor(t * 12), clock * 1.7, t * 12) - 0.5) * 0.8) * spread * hull
      path.lineTo(x1 + (x2 - x1) * t + nx * offset, y1 + (y2 - y1) * t + ny * offset - lift * Math.sin(Math.PI * t))
    }
    ctx.strokeStyle = palette.color(note)
    for (const [wide, alpha] of [
      [15, 0.09],
      [6, 0.25],
      [2.6, 0.8],
    ] as const) {
      ctx.lineWidth = wide * unit * (0.6 + 0.4 * strength)
      ctx.globalAlpha = alpha * strength
      ctx.stroke(path)
    }
    ctx.strokeStyle = '#fffaf0'
    ctx.lineWidth = 1.1 * unit
    ctx.globalAlpha = strength * 0.9
    ctx.stroke(path)
  }

  private drawBall(ctx: CanvasRenderingContext2D, palette: Palette, x: number, y: number, radius: number, clock: number, detail: number): void {
    // Feine Fäden im Inneren
    const threads = Math.round(16 * detail)
    ctx.lineWidth = 1.2
    for (let i = 0; i < threads; i++) {
      const angle = i * 2.399963 + clock * 0.12 * (i % 2 ? 1 : -1)
      const bend = (jag(i * 3, clock * 0.6) - 0.5) * 1.8
      ctx.strokeStyle = palette.color(40 + ((i * 11) % 54))
      ctx.globalAlpha = 0.25 + 0.6 * this.energy
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(
        x + Math.cos(angle + bend) * radius * 0.6,
        y + Math.sin(angle + bend) * radius * 0.6,
        x + Math.cos(angle) * radius * 0.97,
        y + Math.sin(angle) * radius * 0.97,
      )
      ctx.stroke()
    }
    drawLight(ctx, palette.ember(66), x, y, radius * (0.55 + 0.5 * this.energy), 0.75 + 0.25 * this.energy)
    // Glashülle mit Farbrand
    const glass = ctx.createLinearGradient(x - radius, y, x + radius, y)
    for (let i = 0; i <= 4; i++) glass.addColorStop(i / 4, palette.color(40 + i * 14))
    ctx.strokeStyle = glass
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    for (const [wide, alpha] of [
      [0.3, 0.08],
      [0.12, 0.18],
      [0.03, 0.85],
    ] as const) {
      ctx.lineWidth = radius * wide
      ctx.globalAlpha = alpha * (0.6 + 0.4 * this.energy)
      ctx.stroke()
    }
  }
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

/** Zufall, der sich gleitend mit der Zeit ändert. along: Lage zwischen zwei Stützstellen, sonst ganz auf der ersten */
function jag(seed: number, clock: number, along = 0): number {
  const step = Math.floor(clock)
  const part = clock - step
  const smooth = part * part * (3 - 2 * part)
  const at = (s: number) => hash(s + step * 57.31) * (1 - smooth) + hash(s + (step + 1) * 57.31) * smooth
  const t = along - Math.floor(along)
  return at(seed) * (1 - t) + at(seed + 1) * t
}
