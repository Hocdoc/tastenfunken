/** Farbnummer der Akzentfarbe. Sie liegt direkt hinter den 128 MIDI-Noten. */
export const ACCENT = 128

/** Der Verlauf deckt C2 bis C7 ab, dort wird fast immer gespielt. Darüber hinaus bleibt die Randfarbe. */
const LOWEST = 36
const HIGHEST = 96

/**
 * Abgestimmte Farbwelt: ein Verlauf von den tiefen zu den hohen Tönen und dazu eine
 * Akzentfarbe, die sparsam Kontrast setzt.
 */
export class Palette {
  readonly id: string
  readonly name: string
  private readonly table: string[]
  private readonly glows = new Map<number, HTMLCanvasElement>()
  private readonly embers = new Map<number, HTMLCanvasElement>()

  constructor(id: string, name: string, stops: string[], accent: string) {
    this.id = id
    this.name = name
    const points = stops.map(hexToOklab)
    this.table = Array.from({ length: 128 }, (_, note) => {
      const t = Math.min(1, Math.max(0, (note - LOWEST) / (HIGHEST - LOWEST)))
      const position = t * (points.length - 1)
      const i = Math.min(points.length - 2, Math.floor(position))
      return oklabToRgb(points[i]!.map((c, k) => c + (points[i + 1]![k]! - c) * (position - i)))
    })
    this.table[ACCENT] = oklabToRgb(hexToOklab(accent))
  }

  /** Farbe eines Tons. Werte außerhalb des Bereichs bekommen die Randfarbe. */
  color(note: number, alpha = 1): string {
    return `rgba(${this.table[note === ACCENT ? ACCENT : clampNote(note)]}, ${alpha})`
  }

  /** Farbnummer für ein einzelnes Teilchen: meist nah am Ton, manchmal die Akzentfarbe. */
  vary(note: number, accentShare = 0.12): number {
    if (Math.random() < accentShare) return ACCENT
    return clampNote(Math.round(note + (Math.random() - 0.5) * 30))
  }

  /** Verlauf für die Auswahl in der Bedienleiste. */
  get css(): string {
    const colors = [0, 0.25, 0.5, 0.75, 1].map((t) => this.color(Math.round(LOWEST + t * (HIGHEST - LOWEST))))
    return `linear-gradient(90deg, ${colors.join(', ')})`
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
        [0.2, this.color(n, 1)],
        [0.5, this.color(n, 0.3)],
        [1, this.color(n, 0)],
      ]),
    )
  }
}

/** Die erste ist voreingestellt. */
export const PALETTES: readonly Palette[] = [
  new Palette('abendrot', 'Abendrot', ['#7a4dff', '#d63fc0', '#ff4f7b', '#ff8a45', '#ffc94f', '#fff0b0'], '#3fd9d0'),
  new Palette('juwelen', 'Juwelen', ['#ff3b5c', '#ff9a2e', '#ffd84a', '#35dd8e', '#35a2ff', '#b06bff'], '#fff4dc'),
  new Palette('polarlicht', 'Polarlicht', ['#38f59a', '#2fdccb', '#4aa8ff', '#8a74ff', '#e06bff', '#ff9ad5'], '#ffd070'),
  new Palette('glut', 'Glut', ['#ff3030', '#ff7024', '#ffbe40', '#ffecbe', '#a0d0ff', '#6892ff'], '#ff5fa2'),
  new Palette('gold', 'Gold', ['#ff7a1c', '#ffa024', '#ffc23a', '#ffd468', '#ffe6a8'], '#fff6e0'),
]

function clampNote(note: number): number {
  return Math.min(127, Math.max(0, Math.round(note)))
}

/** Mischen in OKLab hält Zwischentöne leuchtend. In RGB würden sie grau. */
function hexToOklab(hex: string): number[] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function oklabToRgb([L, a, b]: number[]): string {
  const l = (L! + 0.3963377774 * a! + 0.2158037573 * b!) ** 3
  const m = (L! - 0.1055613458 * a! - 0.0638541728 * b!) ** 3
  const s = (L! - 0.0894841775 * a! - 1.291485548 * b!) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map((c) => {
      const x = Math.min(1, Math.max(0, c))
      return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
    })
    .join(', ')
}

function cached(
  cache: Map<number, HTMLCanvasElement>,
  note: number,
  create: (note: number) => HTMLCanvasElement,
): HTMLCanvasElement {
  // Nachbartöne unterscheiden sich kaum, je drei teilen sich ein Bild.
  const key = note === ACCENT ? ACCENT : Math.round(note / 3) * 3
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
