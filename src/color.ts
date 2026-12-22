import { FIRST_NOTE, LAST_NOTE } from './keyboard-layout'

type Rgb = [number, number, number]

/** Farbverlauf über die Klaviatur, von den tiefen zu den hohen Tönen. */
export class Palette {
  private readonly table: string[]
  private readonly glows = new Map<number, HTMLCanvasElement>()
  private readonly embers = new Map<number, HTMLCanvasElement>()

  constructor(stops: Rgb[]) {
    this.table = Array.from({ length: 128 }, (_, note) => {
      const t = Math.min(1, Math.max(0, (note - FIRST_NOTE) / (LAST_NOTE - FIRST_NOTE)))
      const position = t * (stops.length - 1)
      const i = Math.min(stops.length - 2, Math.floor(position))
      const mix = (c: 0 | 1 | 2) =>
        Math.round(stops[i]![c] + (stops[i + 1]![c] - stops[i]![c]) * (position - i))
      return `${mix(0)}, ${mix(1)}, ${mix(2)}`
    })
  }

  color(note: number, alpha = 1): string {
    return `rgba(${this.table[note] ?? this.table[60]}, ${alpha})`
  }

  /** Weicher Lichthof in der Farbe des Tons. */
  glow(note: number): HTMLCanvasElement {
    return cached(this.glows, note, (n) =>
      radial(128, [
        [0, this.color(n, 0.9)],
        [0.12, this.color(n, 0.55)],
        [0.35, this.color(n, 0.18)],
        [0.65, this.color(n, 0.05)],
        [1, this.color(n, 0)],
      ]),
    )
  }

  /** Kleiner Funke: weißglühender Kern, farbiger Saum. */
  ember(note: number): HTMLCanvasElement {
    return cached(this.embers, note, (n) =>
      radial(24, [
        [0, 'rgba(255, 252, 240, 1)'],
        [0.22, this.color(n, 0.95)],
        [0.5, this.color(n, 0.25)],
        [1, this.color(n, 0)],
      ]),
    )
  }
}

export const GOLD = new Palette([
  [255, 122, 28],
  [255, 160, 36],
  [255, 194, 58],
  [255, 212, 104],
  [255, 230, 168],
])

/** Glühfarben: tiefe Töne glimmen rot, hohe strahlen blauweiß. */
export const EMBER = new Palette([
  [255, 48, 48],
  [255, 112, 36],
  [255, 190, 64],
  [255, 236, 190],
  [160, 208, 255],
  [104, 146, 255],
])

/** Echte Polarlichtfarben: Grün über Türkis zu Violett. */
export const POLAR = new Palette([
  [40, 255, 122],
  [56, 246, 168],
  [64, 208, 232],
  [122, 132, 255],
  [214, 96, 255],
])

function cached(
  cache: Map<number, HTMLCanvasElement>,
  note: number,
  create: (note: number) => HTMLCanvasElement,
): HTMLCanvasElement {
  // Nachbartöne unterscheiden sich kaum, je drei teilen sich ein Bild.
  const key = Math.round(note / 3) * 3
  let sprite = cache.get(key)
  if (!sprite) cache.set(key, (sprite = create(key)))
  return sprite
}

export function radial(size: number, stops: [number, string][]): HTMLCanvasElement {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = size
  const ctx = sprite.getContext('2d')!
  const half = size / 2
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
  for (const [offset, color] of stops) gradient.addColorStop(offset, color)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return sprite
}

/** Zeichnet ein Lichtbild mittig auf einen Punkt. Deutlich schneller als shadowBlur. */
export function drawLight(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  radiusX: number,
  alpha: number,
  radiusY = radiusX,
): void {
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha))
  ctx.drawImage(sprite, x - radiusX, y - radiusY, radiusX * 2, radiusY * 2)
  ctx.globalAlpha = 1
}
