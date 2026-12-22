import { FIRST_NOTE, LAST_NOTE } from './keyboard-layout'

/** Glühfarben: tiefe Töne glimmen rot, hohe strahlen blauweiß. */
const STOPS: [number, number, number][] = [
  [255, 58, 62],
  [255, 118, 44],
  [255, 192, 72],
  [255, 238, 198],
  [172, 214, 255],
  [122, 160, 255],
]

const TABLE = Array.from({ length: 128 }, (_, note) => {
  const t = Math.min(1, Math.max(0, (note - FIRST_NOTE) / (LAST_NOTE - FIRST_NOTE)))
  const position = t * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(position))
  const mix = (c: number) =>
    Math.round(STOPS[i]![c]! + (STOPS[i + 1]![c]! - STOPS[i]![c]!) * (position - i))
  return `${mix(0)}, ${mix(1)}, ${mix(2)}`
})

export function noteColor(note: number, alpha = 1): string {
  return `rgba(${TABLE[note] ?? TABLE[60]}, ${alpha})`
}

const glows = new Map<number, HTMLCanvasElement>()

/** Vorgerenderter weicher Lichtpunkt. Deutlich schneller als shadowBlur. */
export function glowSprite(note: number): HTMLCanvasElement {
  let sprite = glows.get(note)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 128
    const ctx = sprite.getContext('2d')!
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, noteColor(note, 0.9))
    gradient.addColorStop(0.25, noteColor(note, 0.4))
    gradient.addColorStop(1, noteColor(note, 0))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
    glows.set(note, sprite)
  }
  return sprite
}

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  note: number,
  x: number,
  y: number,
  radius: number,
  alpha: number,
): void {
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(glowSprite(note), x - radius, y - radius, radius * 2, radius * 2)
  ctx.globalAlpha = 1
}
