import type { Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

const SECONDS_ON_SCREEN = 5
/** So lange läuft ein Band nach dem Loslassen noch spitz aus. Kurze Töne werden dadurch zu Schleifen. */
const TAIL = 1.3
/** So lange dauert es, bis es seine volle Breite hat. */
const OPENING = 0.75
/** Abstand der Stützpunkte in Sekunden */
const STEP = 0.05
const STRANDS = 11

/** Jeder Ton webt ein Band aus feinen Lichtfäden, das aufsteigt, sich verdreht und im Wind weht. */
export class Silk implements Visual {
  private readonly voices = new Set<Voice>()
  private readonly dust = new Dust()
  private readonly fills = new Map<number, CanvasGradient>()
  private fillsFor: { floor: number; palette: Palette | null } = { floor: 0, palette: null }

  noteOn(voice: Voice, { layout, floor, calm, detail, palette }: Scene): void {
    const { center, width } = keyFor(layout, voice.note)
    const count = (15 + 50 * voice.velocity) * detail * (calm ? 0.2 : 1)
    this.dust.emitMotes(palette, voice.note, center, floor, width, count, voice.velocity * 0.7, floor / 640)
  }

  draw({ ctx, time, dt, voices, layout, floor, width, calm, detail, palette }: Frame): void {
    for (const voice of voices) this.voices.add(voice)
    const speed = floor / SECONDS_ON_SCREEN
    const unit = floor / 640
    const strands = Math.max(5, Math.round(STRANDS * detail))
    const sway = calm ? 0.35 : 1

    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = ctx.lineJoin = 'round'
    for (const voice of this.voices) {
      const release = voice.released ?? time
      // Mit Haltepedal läuft der Faden weiter, bis der Ton verklingt.
      const close = Math.max(release, Math.min(voice.ended ?? time, release + 4)) + TAIL
      const end = Math.min(time, close)
      if ((time - end) * speed > floor * 1.05) {
        this.voices.delete(voice)
        continue
      }
      const key = keyFor(layout, voice.note)
      const body = Math.max(key.width, 9 * unit) * (0.7 + 1.5 * voice.velocity)
      const oldest = Math.max(voice.start, time - SECONDS_ON_SCREEN * 1.05)

      // Mittellinie und Breite an jedem Stützpunkt, vom jüngsten zum ältesten
      const points: { x: number; y: number; wide: number; twist: number }[] = []
      for (let t = end; ; t = Math.max(oldest, t - STEP)) {
        const age = time - t
        const y = floor - age * speed
        const free = Math.min(1, age / 1.3)
        const flow =
          Math.sin(y * (0.0085 / unit) + time * 0.7 + key.center * 0.006) * 34 +
          Math.sin(y * (0.019 / unit) - time * 1.1 + voice.note * 0.8) * 13
        // Der Anfang des Bands ist spitz, dann folgt die Breite dem Ausklingen.
        const attack = ease((t - voice.start) / OPENING)
        const held = t <= release ? 1 : 0.3 + 0.7 * Math.exp(-(t - release) * 1.3)
        const closing = voice.released === null ? 1 : ease((close - t) / TAIL)
        points.push({
          x: key.center + flow * unit * sway * free,
          y,
          wide: body * attack * held * closing * (0.8 + 1.5 * free),
          twist: age * 1.15 + voice.note * 0.9 + (calm ? 0 : Math.sin(time * 0.4 + voice.note)),
        })
        if (t <= oldest) break
      }
      if (points.length < 2) continue

      ctx.strokeStyle = ctx.fillStyle = this.fill(ctx, palette, voice.note, floor)
      const strength = 0.45 + 0.55 * voice.velocity
      const at = (p: (typeof points)[number], u: number) => p.x + p.wide * u * Math.cos(p.twist + u * 0.9)

      // Durchscheinendes Gewebe, darüber die einzelnen Fäden
      ctx.globalAlpha = 0.13 * strength
      for (const share of [1, 0.6]) {
        ctx.beginPath()
        for (const p of points) ctx.lineTo(at(p, -share), p.y)
        for (let i = points.length - 1; i >= 0; i--) ctx.lineTo(at(points[i]!, share), points[i]!.y)
        ctx.fill()
      }
      for (let i = 0; i < strands; i++) {
        const u = (i / (strands - 1)) * 2 - 1
        const edge = Math.abs(u) === 1 || Math.abs(u) < 0.01
        ctx.globalAlpha = (edge ? 0.85 : 0.34) * strength
        ctx.lineWidth = (edge ? 1.7 : 0.9) * Math.max(0.8, unit)
        ctx.beginPath()
        for (const p of points) ctx.lineTo(at(p, u), p.y)
        ctx.stroke()
      }
    }

    for (const voice of voices) {
      if (voice.released !== null || Math.random() > dt * detail * (calm ? 4 : 30)) continue
      const { center, width: keyWidth } = keyFor(layout, voice.note)
      this.dust.emitMotes(palette, voice.note, center, floor, keyWidth, 1, 0.4, unit)
    }
    this.dust.draw(ctx, palette, time, dt, unit, calm ? 0 : Math.sin(time * 0.3) * width * 0.01)
    ctx.globalCompositeOperation = 'source-over'
  }

  private fill(ctx: CanvasRenderingContext2D, palette: Palette, note: number, floor: number): CanvasGradient {
    if (this.fillsFor.floor !== floor || this.fillsFor.palette !== palette) {
      this.fills.clear()
      this.fillsFor = { floor, palette }
    }
    let gradient = this.fills.get(note)
    if (!gradient) {
      gradient = ctx.createLinearGradient(0, floor, 0, 0)
      gradient.addColorStop(0, '#fffbe9')
      gradient.addColorStop(0.07, palette.color(note + 8))
      gradient.addColorStop(0.35, palette.color(note - 4))
      gradient.addColorStop(0.7, palette.color(note + 18, 0.75))
      gradient.addColorStop(1, palette.color(note + 30, 0))
      this.fills.set(note, gradient)
    }
    return gradient
  }
}

/** Weicher Übergang von 0 nach 1 */
function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
