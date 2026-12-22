import { drawLight, radial, type Palette } from './color'
import type { Voice } from './voices'

const RAYS = 14

/** Strahlenkranz mit ungleich langen, nach außen dünner werdenden Zacken. */
function createStar(): HTMLCanvasElement {
  const size = 256
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const ctx = sprite.getContext('2d')!
  ctx.translate(size / 2, size / 2)
  for (let i = 0; i < RAYS; i++) {
    const length = (size / 2) * (0.42 + 0.58 * Math.abs(Math.sin(i * 2.4 + 0.6)))
    const gradient = ctx.createLinearGradient(0, 0, length, 0)
    gradient.addColorStop(0, 'rgba(255, 250, 232, 0.85)')
    gradient.addColorStop(0.3, 'rgba(255, 244, 214, 0.25)')
    gradient.addColorStop(1, 'rgba(255, 240, 200, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(0, -2.2)
    ctx.lineTo(length, 0)
    ctx.lineTo(0, 2.2)
    ctx.fill()
    ctx.rotate((Math.PI * 2) / RAYS)
  }
  return sprite
}

let star: HTMLCanvasElement | undefined
let core: HTMLCanvasElement | undefined

/** Wie hell eine Taste leuchtet: gedrückt kräftig, nur vom Pedal gehalten schwach. */
export function lightOf(voice: Voice): number {
  if (voice.released === null) return 0.5 + 0.5 * voice.level
  return voice.level * (voice.ended === null ? 0.16 : 0.45)
}

/** Gleißender Lichtpunkt dort, wo der Ton entsteht. Erwartet additive Mischung. */
export function drawFlare(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  voice: Voice,
  x: number,
  y: number,
  size: number,
  time: number,
  calm: boolean,
): void {
  star ??= createStar()
  core ??= radial(64, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.3, 'rgba(255, 252, 238, 0.75)'],
    [1, 'rgba(255, 244, 210, 0)'],
  ])
  const light = lightOf(voice)
  // Beim Anschlag kurz überstrahlt, danach leichtes Flirren. Bewusst schwach, damit nichts blitzt.
  const strike = Math.exp(-(time - voice.start) / 0.16) * (0.3 + 0.9 * voice.velocity)
  const shimmer = calm ? 1 : 1 + 0.06 * Math.sin(time * 9 + voice.note)
  const radius = size * (1 + strike * 0.8) * shimmer * (0.75 + 0.5 * voice.velocity)
  const glow = palette.glow(voice.note)

  drawLight(ctx, glow, x, y, radius * 7, light * 0.55)
  drawLight(ctx, glow, x, y, radius * 3, light * 0.9)
  drawLight(ctx, glow, x, y, radius * 9, light * 0.8, radius * 0.45)
  if (voice.released === null) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(voice.note + (calm ? 0 : time * 0.12))
    drawLight(ctx, star, 0, 0, radius * 4.2, light * (0.4 + strike * 0.6))
    ctx.restore()
  }
  drawLight(ctx, core, x, y, radius * 1.7, light, radius * 1.1)
}
