import { NOTE_NAMES } from '../chord'
import { drawLight } from '../color'
import type { Voice } from '../voices'
import type { Frame, Visual } from './visual'

const FONT = '700 100px "Bricolage Grotesque Variable", sans-serif'
/** Töne, die so kurz nacheinander kommen, gelten als gemeinsam angeschlagen. */
const CHORD_SECONDS = 0.08
const FADE_SECONDS = 0.25
/** Abstand zwischen den Namen eines Akkords, bei Schriftgröße 100 */
const GAP = 34

interface Shown {
  voice: Voice
  name: string
  light: number
}

/** Zeigt nur, was gerade angeschlagen wurde: den Notennamen, so groß wie möglich. */
export class Names implements Visual {
  private shown: Shown[] = []
  private struck = 0

  noteOn(voice: Voice): void {
    if (voice.start - this.struck > CHORD_SECONDS) {
      this.shown = []
      this.struck = voice.start
    }
    const name = NOTE_NAMES[voice.note % 12]!
    // Oktaven tragen denselben Namen, er steht dann nur einmal da.
    this.shown = this.shown.filter((s) => s.name !== name)
    this.shown.push({ voice, name, light: 1 })
    this.shown.sort((a, b) => a.voice.note - b.voice.note)
  }

  draw({ ctx, time, dt, width, top, floor, calm, palette }: Frame): void {
    if (this.shown.length === 0) return
    ctx.font = FONT
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const widths = this.shown.map((s) => ctx.measureText(s.name).width)
    const total = widths.reduce((sum, w) => sum + w, 0) + GAP * (widths.length - 1)
    const capHeight = ctx.measureText('H').actualBoundingBoxAscent

    const strike = calm ? 0 : Math.exp(-(time - this.struck) / 0.09)
    const scale = Math.min((width * 0.86) / total, ((floor - top) * 0.62) / capHeight) * (1 + 0.05 * strike)
    const middle = (top + floor) / 2
    const baseline = middle + (capHeight * scale) / 2

    let x = (width - total * scale) / 2
    this.shown.forEach((item, i) => {
      const { voice, name } = item
      // Solange die Taste liegt, bleibt der Name gut lesbar. Danach klingt er mit dem Ton aus.
      const target = voice.released === null ? 0.65 + 0.35 * voice.level : voice.ended === null ? voice.level : 0
      item.light += (target - item.light) * (1 - Math.exp(-dt / FADE_SECONDS))
      const nameWidth = widths[i]! * scale

      ctx.globalCompositeOperation = 'lighter'
      const center = x + nameWidth / 2
      drawLight(ctx, palette.glow(voice.note), center, middle, nameWidth * 1.1, item.light * 0.5, capHeight * scale * 1.3)
      ctx.globalCompositeOperation = 'source-over'

      ctx.save()
      ctx.translate(x, baseline)
      ctx.scale(scale, scale)
      const gradient = ctx.createLinearGradient(0, -capHeight, 0, 0)
      gradient.addColorStop(0, palette.color(voice.note - 14))
      gradient.addColorStop(0.5, palette.color(voice.note))
      gradient.addColorStop(1, palette.color(voice.note + 16))
      ctx.globalAlpha = Math.min(1, item.light)
      ctx.fillStyle = gradient
      ctx.fillText(name, 0, 0)
      ctx.restore()
      x += nameWidth + GAP * scale
    })
    this.shown = this.shown.filter((s) => s.light > 0.01)
  }
}
