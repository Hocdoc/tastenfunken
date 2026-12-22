import { drawLight, type Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Visual } from './visual'

interface Vine {
  voice: Voice
  /** Länge des Triebs, in Pixeln bei 640 Pixeln Bühnenhöhe */
  length: number
  /** 0 Knospe bis 1 offene Blüte */
  bloom: number
  /** Sekunden, seit die Blüte offen ist */
  open: number
  phase: number
  /** Wuchs: Keine zwei Ranken werden gleich hoch. */
  vigour: number
}

const MAX_VINES = 70
const KNOT = 44
const LINGER = 2.6
const FADE = 1.8

/** Aus jeder Taste wächst eine leuchtende Ranke, solange der Ton gehalten wird. Beim Loslassen blüht sie auf. */
export class Vines implements Visual {
  private vines: Vine[] = []
  private readonly dust = new Dust()

  noteOn(voice: Voice): void {
    // Eine neue Ranke an derselben Taste löst die alte ab.
    for (const vine of this.vines) if (vine.voice.note === voice.note) vine.open = Math.max(vine.open, LINGER)
    this.vines.push({ voice, length: 0, bloom: 0, open: 0, phase: (voice.note * 1.7 + this.vines.length * 2.3) % 6.28, vigour: 0.55 + 1.05 * Math.random() })
    if (this.vines.length > MAX_VINES) this.vines.shift()
  }

  draw({ ctx, time, dt, layout, floor, top, palette, calm, detail }: Frame): void {
    const unit = floor / 640
    const tallest = ((floor - top) / unit) * 0.86

    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = ctx.lineJoin = 'round'
    for (const vine of this.vines) {
      const { voice, phase } = vine
      // Auch ein kurzer Ton treibt ein Stück aus, je fester der Anschlag, desto weiter.
      const least = (70 + 230 * voice.velocity) * vine.vigour
      const growing = (voice.released === null && vine.length < tallest) || vine.length < Math.min(least, tallest)
      if (growing) vine.length += dt * (vine.length < least ? 420 : 95)
      else {
        const before = vine.bloom
        vine.bloom = Math.min(1, vine.bloom + dt * 1.7)
        if (vine.bloom === 1 && voice.released !== null) vine.open += dt
        if (before === 0) {
          const [tipX, tipY] = this.at(vine, vine.length, keyFor(layout, voice.note).center, floor, unit, time, calm)
          this.dust.emitMotes(palette, voice.note + 12, tipX, tipY, 12 * unit, 34 * voice.velocity * detail * (calm ? 0.3 : 1), 0.3, unit)
        }
      }
      const alpha = Math.min(1, 1 - (vine.open - LINGER) / FADE)
      if (alpha > 0) this.drawVine(ctx, palette, vine, keyFor(layout, voice.note).center, floor, unit, time, calm, alpha * (0.65 + 0.35 * voice.velocity), phase)
    }
    this.vines = this.vines.filter((v) => v.open < LINGER + FADE)
    this.dust.draw(ctx, palette, time, dt, unit)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Punkt auf dem Trieb, `s` Einheiten von der Taste entfernt */
  private at({ phase }: Vine, s: number, x: number, floor: number, unit: number, time: number, calm: boolean): [number, number] {
    const free = Math.min(1, s / 160)
    const wind = calm ? 0 : Math.sin(time * 0.8 + s * 0.006 + x * 0.01) * 13 * free * (s / 300)
    return [x + (Math.sin(s * 0.021 + phase) * 17 + Math.sin(s * 0.0087 + phase * 2) * 26) * free * unit + wind * unit, floor - s * unit]
  }

  private drawVine(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    vine: Vine,
    x: number,
    floor: number,
    unit: number,
    time: number,
    calm: boolean,
    alpha: number,
    phase: number,
  ): void {
    const { voice, length } = vine
    const { note } = voice
    const point = (s: number) => this.at(vine, s, x, floor, unit, time, calm)
    const stem = new Path2D()
    for (let s = 0; s < length; s += 9) stem.lineTo(...point(s))
    stem.lineTo(...point(length))
    const color = ctx.createLinearGradient(0, floor, 0, floor - length * unit)
    color.addColorStop(0, '#fff8e2')
    color.addColorStop(0.12, palette.color(note + 6))
    color.addColorStop(0.6, palette.color(note - 10))
    color.addColorStop(1, palette.color(note + 14))

    const curls = new Path2D()
    const leaves = new Path2D()
    for (let i = 1; i * KNOT < length - 8; i++) {
      const s = i * KNOT + ((i * 17) % 13) - (phase * 7) % 40
      const side = (i + Math.floor(phase)) % 2 ? 1 : -1
      const grown = Math.min(1, (length - s) / 95)
      if (grown <= 0) continue
      const [px, py] = point(s)
      if (i % 3 === 0) {
        this.leaf(leaves, px, py, side, 25 * unit * grown)
        continue
      }
      // Eingerollte Seitentriebe
      let angle = -Math.PI / 2 + side * 0.75
      let [cx, cy] = [px, py]
      curls.moveTo(cx, cy)
      const steps = Math.ceil(20 * grown)
      for (let k = 0; k < steps; k++) {
        const t = k / 20
        const stride = (6.4 - 5.2 * t) * unit * (0.8 + 0.4 * voice.velocity)
        cx += Math.cos(angle) * stride
        cy += Math.sin(angle) * stride
        angle += side * (0.05 + t * 0.62)
        curls.lineTo(cx, cy)
      }
    }

    ctx.strokeStyle = ctx.fillStyle = color
    for (const [wide, strength] of [
      [11, 0.08],
      [5, 0.2],
      [2.2, 1],
    ] as const) {
      ctx.globalAlpha = alpha * strength
      ctx.lineWidth = wide * unit
      ctx.stroke(stem)
      ctx.lineWidth = wide * 0.6 * unit
      ctx.stroke(curls)
    }
    ctx.globalAlpha = alpha * 0.4
    ctx.fill(leaves)
    ctx.globalAlpha = alpha * 0.9
    ctx.lineWidth = 1.1 * unit
    ctx.stroke(leaves)

    const [tipX, tipY] = point(length)
    if (vine.bloom === 0) {
      drawLight(ctx, palette.ember(note + 12), tipX, tipY, 11 * unit, alpha)
      return
    }
    this.flower(ctx, palette, note, tipX, tipY, (17 + 23 * voice.velocity) * unit, vine.bloom, alpha, phase + (calm ? 0 : Math.sin(time * 0.7 + phase) * 0.15))
  }

  private leaf(path: Path2D, x: number, y: number, side: number, size: number): void {
    const [tipX, tipY] = [x + side * size * 1.05, y - size * 0.85]
    path.moveTo(x, y)
    path.quadraticCurveTo(x + side * size * 0.15, y - size * 0.95, tipX, tipY)
    path.quadraticCurveTo(x + side * size * 0.95, y - size * 0.02, x, y)
  }

  private flower(ctx: CanvasRenderingContext2D, palette: Palette, note: number, x: number, y: number, size: number, bloom: number, alpha: number, turn: number): void {
    // Federnd aufspringen
    const open = 1 - (1 - bloom) ** 3 * Math.cos(bloom * 5)
    drawLight(ctx, palette.glow(note + 8), x, y, size * 3 * open, alpha * 0.4)
    // Blüten verdecken einander, sonst brennen dichte Stellen weiß aus.
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    for (const [count, reach, shade] of [
      [7, 1, note - 6],
      [5, 0.62, note + 16],
    ] as const) {
      const length = size * reach * open
      const petal = ctx.createLinearGradient(0, 0, length, 0)
      petal.addColorStop(0, palette.color(shade - 16))
      petal.addColorStop(0.55, palette.color(shade + 6))
      petal.addColorStop(1, palette.color(shade))
      ctx.fillStyle = ctx.strokeStyle = petal
      ctx.lineWidth = Math.max(0.8, size * 0.035)
      for (let i = 0; i < count; i++) {
        ctx.rotate((Math.PI * 2) / count)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(length * 0.35, -length * 0.42, length * 0.9, -length * 0.36, length, 0)
        ctx.bezierCurveTo(length * 0.9, length * 0.36, length * 0.35, length * 0.42, 0, 0)
        ctx.globalAlpha = alpha * 0.7
        ctx.fill()
        ctx.globalAlpha = alpha * 0.9
        ctx.stroke()
      }
    }
    ctx.restore()
    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.ember(note + 20), x, y, size * 0.4 * open, alpha)
  }
}
