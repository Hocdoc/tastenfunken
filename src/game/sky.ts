import { drawLight, type Palette } from '../color'

interface Sky {
  width: number
  /** Höhe des Horizonts */
  ground: number
  /** Leuchten, 0 bis 1 */
  glow: number
  time: number
  calm: boolean
}

export function drawStars(ctx: CanvasRenderingContext2D, palette: Palette, sky: Sky, offset = 0): void {
  const { width, ground, glow, time, calm } = sky
  for (let i = 0; i < 90; i++) {
    const span = width + 8
    const x = (((random(i) * 1.1 * width - offset) % span) + span) % span
    const twinkle = calm ? 0.6 : 0.6 + 0.4 * Math.sin(time * (1 + random(i + 300) * 2) + i)
    const size = 0.7 + random(i + 200) * 1.3
    ctx.fillStyle = palette.color(40 + ((i * 11) % 56), (0.25 + glow * 0.65) * twinkle)
    ctx.fillRect(x - size, random(i + 100) * ground * 0.75, size * 2, size * 2)
  }
}

export function drawAurora(ctx: CanvasRenderingContext2D, palette: Palette, sky: Sky): void {
  const { width, ground, glow, time, calm } = sky
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 6; i++) {
    const drift = calm ? 0 : Math.sin(time * 0.17 + i * 1.9) * width * 0.07
    const x = ((i + 0.5) / 6) * width + drift
    const y = ground * (0.42 + 0.14 * Math.sin(i * 2.3 + (calm ? 0 : time * 0.21)))
    drawLight(ctx, palette.glow(42 + i * 10), x, y, width * 0.24, 0.1 + glow * 0.42, ground * 0.62)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Immer dieselbe Zufallszahl zwischen 0 und 1 für dieselbe Stelle */
export function random(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453
  return x - Math.floor(x)
}

/** Merkt, wenn ein Gerät nicht mitkommt. Dann fallen aufwendige Teile des Bildes weg. */
export class Pace {
  private detail = 1
  private frameTime = 1 / 60

  /** Liefert true, solange alles gezeichnet werden kann. */
  measure(dt: number): boolean {
    this.frameTime += (dt - this.frameTime) * 0.05
    const change = this.frameTime > 1 / 42 ? -0.01 : this.frameTime < 1 / 55 ? 0.001 : 0
    this.detail = Math.min(1, Math.max(0, this.detail + change))
    return this.detail > 0.5
  }
}
