import { drawLight } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import type { Frame, Visual } from './visual'

const SECONDS_TO_EDGE = 5.5
const SECTORS = 6
/** Halber Winkel eines Sektors. Darin liegt eine Oktave, gespiegelt ergibt sie den ganzen. */
const WEDGE = Math.PI / SECTORS
const RINGS = 8

/**
 * Das Notenband im Kreis: Töne wachsen aus der Mitte nach außen und spiegeln sich
 * zwölffach. Die Tonart bestimmt das Muster, die Anschläge seinen Rhythmus.
 */
export class Kaleidoscope implements Visual {
  private readonly voices = new Set<Voice>()
  private spin = 0
  private energy = 0

  draw({ ctx, time, dt, voices, layout, width, top, floor, calm, palette, detail }: Frame): void {
    for (const voice of voices) this.voices.add(voice)
    const x = width / 2
    const y = top + (floor - top) * 0.5
    const edge = Math.max(width * 0.5, (floor - top) * 0.8)
    const speed = edge / SECONDS_TO_EDGE
    const start = Math.min(width, floor) * 0.035
    const level = Math.min(1, voices.reduce((sum, v) => sum + v.level, 0) * 0.3)
    this.energy += (level - this.energy) * (1 - Math.exp(-dt * 5))
    if (!calm) this.spin += dt * (0.05 + 0.09 * this.energy)

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, width, floor)
    ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = ctx.lineJoin = 'round'

    // Von jeder neuen Taste fließt kurz ein Lichtfaden in die Mitte.
    for (const voice of voices) {
      const light = Math.exp(-(time - voice.start) * 2.6) * (0.3 + 0.7 * voice.velocity)
      if (light < 0.03) continue
      const { center } = keyFor(layout, voice.note)
      ctx.strokeStyle = palette.color(voice.note)
      for (const [thick, alpha] of [
        [9, 0.12],
        [2, 0.7],
      ] as const) {
        ctx.lineWidth = thick
        ctx.globalAlpha = light * alpha
        ctx.beginPath()
        ctx.moveTo(center, floor)
        ctx.quadraticCurveTo(center, (floor + y) / 2, x, y)
        ctx.stroke()
      }
    }

    ctx.translate(x, y)
    ctx.rotate(this.spin)
    // Feines Gitter, das auch in Pausen die Form hält
    ctx.strokeStyle = palette.color(60)
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.07 + 0.08 * this.energy
    ctx.beginPath()
    for (let i = 0; i < SECTORS * 2; i++) {
      const angle = i * WEDGE
      ctx.moveTo(Math.cos(angle) * start * 2, Math.sin(angle) * start * 2)
      ctx.lineTo(Math.cos(angle) * edge, Math.sin(angle) * edge)
    }
    ctx.stroke()

    const base = ctx.getTransform()
    for (const voice of this.voices) {
      const outer = start + (time - voice.start) * speed
      const inner = start + (time - (voice.released ?? time)) * speed
      if (inner > edge * 1.1) {
        this.voices.delete(voice)
        continue
      }
      const petal = this.petal(voice, inner, Math.max(inner + start * 0.8, outer), edge)
      // Außen verblasst das Muster.
      const fade = Math.min(1, Math.max(0, (edge * 1.1 - inner) / (edge * 0.45)))
      const strength = fade * (0.5 + 0.5 * voice.velocity)
      const reach = ctx.createRadialGradient(0, 0, start, 0, 0, edge * 1.1)
      reach.addColorStop(0, palette.color(voice.note + 10, 0.35))
      reach.addColorStop(0.12, palette.color(voice.note + 8))
      reach.addColorStop(0.45, palette.color(voice.note))
      reach.addColorStop(0.85, palette.color(voice.note - 18, 0.8))
      reach.addColorStop(1, palette.color(voice.note - 24, 0))
      ctx.fillStyle = ctx.strokeStyle = reach
      for (let i = 0; i < SECTORS * 2; i++) {
        ctx.setTransform(base)
        ctx.rotate(Math.floor(i / 2) * WEDGE * 2)
        if (i % 2) ctx.scale(1, -1)
        ctx.globalAlpha = strength * 0.36
        ctx.fill(petal)
        // Der weiche Saum kostet am meisten, langsame Geräte kommen ohne ihn aus.
        if (detail > 0.6) {
          ctx.globalAlpha = strength * 0.13
          ctx.lineWidth = 7
          ctx.stroke(petal)
        }
        ctx.globalAlpha = strength * 0.95
        ctx.lineWidth = 1.5
        ctx.stroke(petal)
      }
    }
    ctx.setTransform(base)

    // Leuchtendes Herz in den Farben der klingenden Töne
    for (const voice of voices) drawLight(ctx, palette.glow(voice.note), 0, 0, start * (4 + 7 * voice.level), voice.level * 0.45)
    drawLight(ctx, palette.ember(66), 0, 0, start * (0.9 + 0.8 * this.energy), 0.5 + 0.5 * this.energy)
    ctx.restore()
  }

  /** Blütenblatt eines Tons. Der Winkel folgt der Tonhöhe in der Oktave, höhere Oktaven werden schmaler. */
  private petal(voice: Voice, inner: number, outer: number, edge: number): Path2D {
    const pitch = ((voice.note % 12) + 0.5) / 12
    const wide = WEDGE * (0.1 + 0.16 * voice.velocity) * (voice.note < 60 ? 1.5 : 1)
    const path = new Path2D()
    const point = (t: number, side: number) => {
      const r = inner + (outer - inner) * t
      // Leichte Drehung nach außen macht aus Strahlen Ranken.
      const angle = WEDGE * pitch + 0.5 * WEDGE * Math.sin((r / edge) * 4) + side * wide * Math.sin(Math.PI * t) ** 0.7
      path.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
    }
    for (let i = 0; i <= RINGS; i++) point(i / RINGS, 1)
    for (let i = RINGS; i >= 0; i--) point(i / RINGS, -1)
    path.closePath()
    return path
  }
}
