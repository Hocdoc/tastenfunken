import { drawGlow, noteColor } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import type { Frame, Visual } from './visual'

const SECONDS_ON_SCREEN = 6

/**
 * Die Töne steigen als Band aus den Tasten auf. Breiter Teil: Taste gedrückt.
 * Schmaler Teil: Taste losgelassen, der Ton klingt durch das Haltepedal weiter.
 */
export class Ribbons implements Visual {
  private readonly voices = new Set<Voice>()

  draw({ ctx, time, voices, layout, floor }: Frame): void {
    for (const voice of voices) this.voices.add(voice)

    const speed = floor / SECONDS_ON_SCREEN
    const y = (t: number) => floor - (time - t) * speed

    for (const voice of this.voices) {
      const end = voice.ended ?? time
      if (y(end) < 0) {
        this.voices.delete(voice)
        continue
      }
      const key = keyFor(layout, voice.note)
      const width = Math.max(3, key.width * (key.black ? 1 : 0.72))
      const top = y(voice.start)
      const keyEnd = y(voice.released ?? time)

      if (y(end) > keyEnd) {
        ctx.fillStyle = noteColor(voice.note, 0.35)
        ctx.fillRect(key.center - width * 0.14, keyEnd, width * 0.28, y(end) - keyEnd)
      }
      ctx.fillStyle = noteColor(voice.note, 0.35 + 0.65 * voice.velocity)
      ctx.beginPath()
      ctx.roundRect(key.center - width / 2, top, width, Math.max(3, keyEnd - top), Math.min(width / 2, 5))
      ctx.fill()
    }

    ctx.globalCompositeOperation = 'lighter'
    for (const voice of voices) {
      const { center, width } = keyFor(layout, voice.note)
      drawGlow(ctx, voice.note, center, floor, 24 + width * 3, voice.level * 0.9)
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
