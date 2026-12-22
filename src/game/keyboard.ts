import { drawLight, type Palette } from '../color'
import { createLayout, keyAt, keyFor, type Key, type KeyboardLayout } from '../keyboard-layout'
import { drawFinger, drawHand, type Finger } from './fingers'
import { HIGHEST, LOWEST } from './levels'
import { SHARP_NAMES } from './notation'

const FELT = 4
/** So viel Platz neben der Klaviatur braucht das Bild der Hand. */
const HAND_SPACE = 150

/** Welcher Finger auf welche Taste gehört */
export interface Fingering {
  keys: ReadonlyMap<number, Finger>
  /** Auch auf den Tasten zeigen? Das verrät, welche zu spielen sind. */
  onKeys: boolean
}
export const FONT = "'Bricolage Grotesque Variable', system-ui, sans-serif"

/** Passt die Auflösung der Zeichenfläche an und liefert ihre Größe in Pixeln der Seite. */
export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): { width: number; height: number } {
  const { clientWidth: width, clientHeight: height } = canvas
  const ratio = Math.min(2, devicePixelRatio)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { width, height }
}

/** Die Klaviatur der Spiele, C4 bis E5, mittig am unteren Rand. */
export class GameKeyboard {
  /** Oberkante. Darüber liegt die Spielwelt. */
  readonly floor: number
  private readonly x: number
  private readonly layout: KeyboardLayout
  private readonly width: number
  private readonly height: number

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
    // Dieselben Werte stehen als --keyboard in game.css.
    const keyboardHeight = Math.max(84, Math.min(width * 0.115, height * 0.24))
    const keyboardWidth = Math.min(width, 860)
    this.floor = height - keyboardHeight - FELT
    this.x = (width - keyboardWidth) / 2
    this.layout = createLayout(keyboardWidth, keyboardHeight, LOWEST, HIGHEST)
  }

  keyAt(clientX: number, clientY: number): Key | null {
    return keyAt(this.layout, clientX - this.x, clientY - this.floor - FELT)
  }

  /** hint: wie stark eine Taste als Hilfe leuchtet, 0 bis 1. colorOf: Farbnummer einer Taste */
  draw(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    pressed: ReadonlySet<number>,
    hint: (note: number) => number,
    time: number,
    colorOf: (note: number) => number = (note) => note,
    fingering?: Fingering,
  ): void {
    const { floor, layout, x, width, height } = this
    ctx.fillStyle = '#030206'
    ctx.fillRect(0, floor, width, height - floor)

    const y = floor + FELT
    ctx.save()
    ctx.translate(x, 0)
    for (const black of [false, true]) {
      for (const key of layout.keys) {
        if (key.black !== black) continue
        const keyHeight = black ? layout.blackHeight : layout.height
        const color = colorOf(key.note)
        const shape = () => {
          ctx.beginPath()
          ctx.roundRect(key.x + (black ? 0 : 1), y, key.width - (black ? 0 : 2), keyHeight, [0, 0, black ? 3 : 5, black ? 3 : 5])
          ctx.fill()
        }
        ctx.fillStyle = black ? '#121015' : '#b4ada8'
        shape()
        const strength = hint(key.note)
        if (strength > 0) {
          ctx.fillStyle = palette.color(color, strength * (0.75 + 0.25 * Math.sin(time * 7)))
          shape()
        }
        if (pressed.has(key.note)) {
          const light = ctx.createLinearGradient(0, y, 0, y + keyHeight)
          light.addColorStop(0, '#fffbe9')
          light.addColorStop(1, palette.color(color))
          ctx.fillStyle = light
          shape()
        }
        if (!black && key.width > 20) {
          ctx.fillStyle = '#2a2328'
          ctx.font = `600 ${Math.min(17, key.width * 0.34)}px ${FONT}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'alphabetic'
          ctx.fillText(SHARP_NAMES[key.note % 12]!, key.center, y + keyHeight - 9)
        }
      }
    }
    ctx.globalCompositeOperation = 'lighter'
    for (const note of pressed) {
      drawLight(ctx, palette.glow(colorOf(note)), keyFor(layout, note).center, floor, layout.height * 0.6, 0.6)
    }
    ctx.globalCompositeOperation = 'source-over'
    if (fingering?.onKeys) {
      const radius = Math.max(8, Math.min(13, layout.height * 0.1))
      for (const [note, finger] of fingering.keys) {
        const key = keyFor(layout, note)
        const bottom = key.black ? layout.blackHeight - radius - 4 : layout.height - radius - 28
        drawFinger(ctx, finger, key.center, y + bottom, radius)
      }
    }
    ctx.restore()
    if (fingering?.keys.size && x >= HAND_SPACE) {
      const lit = new Map([...fingering.keys].map(([note, finger]) => [finger, colorOf(note)]))
      drawHand(ctx, palette, lit, x + layout.width + HAND_SPACE * 0.55, y + 4, Math.min(layout.height - 8, HAND_SPACE * 0.9))
    }
    ctx.fillStyle = '#6d1426'
    ctx.fillRect(x, floor, layout.width, FELT)
  }
}
