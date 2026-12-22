import type { Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

const SECONDS_ON_SCREEN = 4.5
/** Lichthof um die Balken: Überstand in Pixeln und Deckkraft */
const HALO: [number, number][] = [
  [1.5, 0.16],
  [4, 0.09],
  [7, 0.06],
  [11, 0.04],
  [16, 0.025],
  [22, 0.015],
]

/**
 * Glühende Balken steigen aus den Tasten auf und kühlen dabei ab, umwirbelt von
 * leuchtendem Staub. Breiter Teil: Taste gedrückt. Schmaler Teil: Der Ton klingt durch
 * das Haltepedal weiter.
 */
export class Ribbons implements Visual {
  private readonly voices = new Set<Voice>()
  private readonly dust = new Dust()
  private readonly fills = new Map<number, CanvasGradient>()
  private fillsFor: { floor: number; palette: Palette | null } = { floor: 0, palette: null }

  noteOn(voice: Voice, { layout, floor, calm, detail, palette }: Scene): void {
    const { center, width } = keyFor(layout, voice.note)
    const amount = detail * (calm ? 0.2 : 1)
    const unit = floor / 640
    this.dust.emitMotes(palette, voice.note, center, floor, width, (50 + 190 * voice.velocity) * amount, voice.velocity, unit)
    if (!calm) this.dust.emitWisps(palette, voice.note, center, floor, 2 + Math.round(voice.velocity * 4), voice.velocity, unit)
  }

  draw({ ctx, time, dt, voices, layout, floor, calm, detail, palette }: Frame): void {
    for (const voice of voices) this.voices.add(voice)
    const speed = floor / SECONDS_ON_SCREEN
    const y = (t: number) => floor - (time - t) * speed
    const unit = floor / 640

    // Feine Linien an jedem C geben dem Auge Halt.
    ctx.fillStyle = 'rgba(255, 236, 200, 0.07)'
    for (const key of layout.keys) if (key.note % 12 === 0) ctx.fillRect(key.x, 0, 1, floor)

    ctx.globalCompositeOperation = 'lighter'
    for (const voice of this.voices) {
      const end = voice.ended ?? time
      if (y(end) < 0) {
        this.voices.delete(voice)
        continue
      }
      const key = keyFor(layout, voice.note)
      const width = Math.max(4, key.width * (key.black ? 1.05 : 0.8))
      const x = key.center - width / 2
      const top = y(voice.start)
      const bottom = y(voice.released ?? time)
      // Kleine Lücke, damit schnelle Wiederholungen getrennt bleiben.
      const height = Math.max(4, bottom - top - 2)
      const strength = 0.7 + 0.3 * voice.velocity

      ctx.fillStyle = this.fill(ctx, palette, voice.note, floor)
      if (y(end) > bottom) {
        ctx.globalAlpha = 0.3 * strength
        ctx.fillRect(key.center - 1, bottom, 2, y(end) - bottom)
        ctx.globalAlpha = 0.08 * strength
        ctx.fillRect(key.center - 4, bottom, 8, y(end) - bottom)
      }
      for (const [grow, alpha] of HALO) {
        ctx.globalAlpha = alpha * strength
        ctx.beginPath()
        ctx.roundRect(x - grow, top - grow, width + grow * 2, height + grow * 2, width * 0.35 + grow)
        ctx.fill()
      }
      // Der Balken selbst deckt, sonst kippt das Gold durch die Addition ins Grüngelbe.
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = strength
      ctx.beginPath()
      ctx.roundRect(x, top, width, height, Math.min(width * 0.35, height / 2))
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'lighter'
    }

    // Solange die Taste liegt, rieselt weiter Staub aus der Glut.
    for (const voice of voices) {
      if (voice.released !== null) continue
      const expected = dt * detail * (calm ? 6 : 40 + 100 * voice.level)
      const count = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0)
      const { center, width } = keyFor(layout, voice.note)
      this.dust.emitMotes(palette, voice.note, center, floor, width, count, 0.25 + 0.3 * voice.level, unit)
    }
    this.dust.draw(ctx, palette, time, dt, unit)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Farbverlauf über die ganze Höhe: unten weißglühend, dann in der Farbe des Tons, oben in Nachbarfarben auslaufend. */
  private fill(ctx: CanvasRenderingContext2D, palette: Palette, note: number, floor: number): CanvasGradient {
    if (this.fillsFor.floor !== floor || this.fillsFor.palette !== palette) {
      this.fills.clear()
      this.fillsFor = { floor, palette }
    }
    let gradient = this.fills.get(note)
    if (!gradient) {
      gradient = ctx.createLinearGradient(0, floor, 0, 0)
      gradient.addColorStop(0, '#fffbe9')
      gradient.addColorStop(0.04, palette.color(note + 12))
      gradient.addColorStop(0.18, palette.color(note))
      gradient.addColorStop(0.7, palette.color(note - 14, 0.9))
      gradient.addColorStop(1, palette.color(note - 20, 0))
      this.fills.set(note, gradient)
    }
    return gradient
  }
}
