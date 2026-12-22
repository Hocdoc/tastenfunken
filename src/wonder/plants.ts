import { drawLight, type Palette } from '../color'
import type { Chord } from './chords'

export interface Plant {
  chord: Chord
  x: number
  /** Boden, auf dem sie steht */
  y: number
  /** Höhe in Pixeln, ausgewachsen */
  height: number
  /** 0 frisch gekeimt, 1 ausgewachsen */
  growth: number
  /** Leichtes Wiegen, in Bogenmaß */
  sway: number
  /** Zusätzliches Leuchten, 0 bis 1 */
  shine: number
}

/** Dur blüht in den hellen Farben der Farbwelt, Moll in den tiefen. */
export function plantColor({ minor, notes }: Chord): number {
  return minor ? 34 + (notes[0] - 60) * 1.6 : 74 + (notes[0] - 60) * 2.4
}

/** Dur wächst als offene Sonnenblume, Moll als geneigter Stiel mit leuchtenden Glocken. */
export function drawPlant(ctx: CanvasRenderingContext2D, palette: Palette, plant: Plant): void {
  const { chord, x, y, height, growth, sway, shine } = plant
  const color = plantColor(chord)
  const stem = easeOut(Math.min(1, growth * 1.7))
  const bloom = overshoot(Math.min(1, Math.max(0, growth * 1.9 - 0.9)))
  const h = height * stem
  const bend = (chord.minor ? 0.3 : 0.05) * height * stem
  const tip = { x: bend + sway * h, y: -h }

  ctx.save()
  ctx.translate(x, y)
  ctx.lineCap = 'round'
  ctx.strokeStyle = palette.color(color - 18, 0.95)
  ctx.lineWidth = Math.max(1.5, height * 0.022)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-bend * 0.3, -h * 0.75, tip.x, tip.y)
  ctx.stroke()
  for (const side of [-1, 1]) drawLeaf(ctx, palette.color(color - 14, 0.9), side, h, height * 0.17 * stem)

  if (bloom > 0) {
    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.glow(color), tip.x, tip.y, height * (0.42 + shine * 0.3), 0.45 + shine * 0.5)
    ctx.globalCompositeOperation = 'source-over'
    if (chord.minor) drawBells(ctx, palette, chord, tip, height, bloom, sway)
    else drawBlossom(ctx, palette, chord, tip, height * 0.2 * bloom, sway)
  }
  ctx.restore()
}

/** Geschlossene Knospe, wo kein Akkord erklang */
export function drawBud(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, growth: number): void {
  const h = height * 0.3 * easeOut(growth)
  ctx.strokeStyle = '#3b3446'
  ctx.lineWidth = Math.max(1.5, height * 0.02)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x, y - h * 0.8, x + h * 0.25, y - h)
  ctx.stroke()
  ctx.fillStyle = '#554b63'
  ctx.beginPath()
  ctx.ellipse(x + h * 0.3, y - h, h * 0.13, h * 0.2, 0.5, 0, Math.PI * 2)
  ctx.fill()
}

function drawLeaf(ctx: CanvasRenderingContext2D, color: string, side: number, h: number, size: number): void {
  ctx.save()
  ctx.translate(0, -h * (side < 0 ? 0.28 : 0.42))
  ctx.rotate(side * 0.95)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(size * 0.35, -size * 0.6, 0, -size * 1.3)
  ctx.quadraticCurveTo(-size * 0.35, -size * 0.6, 0, 0)
  ctx.fill()
  ctx.restore()
}

/** Blütenblätter je Akkord, damit man C, F und G unterscheiden kann */
const PETALS: Record<string, { count: number; width: number }> = {
  C: { count: 9, width: 0.34 },
  F: { count: 6, width: 0.55 },
  G: { count: 14, width: 0.2 },
}

function drawBlossom(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  chord: Chord,
  tip: { x: number; y: number },
  radius: number,
  sway: number,
): void {
  const { count, width } = PETALS[chord.short]!
  const color = plantColor(chord)
  ctx.save()
  ctx.translate(tip.x, tip.y)
  ctx.rotate(sway * 2)
  for (const [scale, shift, tint] of [
    [1, 0, -9],
    [0.72, 0.5, 4],
  ] as const) {
    ctx.fillStyle = palette.color(color + tint)
    for (let i = 0; i < count; i++) {
      ctx.save()
      ctx.rotate(((i + shift) / count) * Math.PI * 2)
      const r = radius * scale
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(r * width * 1.3, -r * 0.45, r * width, -r, 0, -r)
      ctx.bezierCurveTo(-r * width, -r, -r * width * 1.3, -r * 0.45, 0, 0)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.fillStyle = palette.color(color - 26)
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.27, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff6dc'
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.13, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Zahl der Glocken je Akkord */
const BELLS: Record<string, number> = { a: 3, d: 5, e: 4 }

function drawBells(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  chord: Chord,
  tip: { x: number; y: number },
  height: number,
  bloom: number,
  sway: number,
): void {
  const count = BELLS[chord.short]!
  const color = plantColor(chord)
  // Ein Zweig neigt sich von der Spitze herab, daran hängen die Glocken.
  const reach = height * 0.42 * bloom
  const point = (t: number) => ({ x: tip.x + reach * t, y: tip.y - height * 0.06 * Math.sin(t * Math.PI) + height * 0.2 * t * t })
  ctx.strokeStyle = palette.color(color - 10, 0.95)
  ctx.lineWidth = Math.max(1.2, height * 0.014)
  ctx.beginPath()
  ctx.moveTo(tip.x, tip.y)
  for (let i = 1; i <= 8; i++) ctx.lineTo(point(i / 8).x, point(i / 8).y)
  ctx.stroke()

  for (let i = 0; i < count; i++) {
    const at = point((i + 0.4) / (count - 0.4))
    const size = height * (0.115 - i * 0.009) * bloom * (count > 4 ? 0.85 : 1)
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.rotate(sway * 4 + Math.sin(i * 2.1) * 0.12)
    const light = ctx.createLinearGradient(0, 0, 0, size * 1.6)
    light.addColorStop(0, palette.color(color - 4))
    light.addColorStop(1, palette.color(color + 16))
    ctx.fillStyle = light
    ctx.beginPath()
    ctx.moveTo(0, size * 0.1)
    ctx.bezierCurveTo(size * 0.7, size * 0.2, size * 0.45, size * 1.1, size * 0.85, size * 1.5)
    ctx.quadraticCurveTo(size * 0.42, size * 1.3, 0, size * 1.6)
    ctx.quadraticCurveTo(-size * 0.42, size * 1.3, -size * 0.85, size * 1.5)
    ctx.bezierCurveTo(-size * 0.45, size * 1.1, -size * 0.7, size * 0.2, 0, size * 0.1)
    ctx.fill()
    ctx.fillStyle = '#fff6dc'
    ctx.beginPath()
    ctx.arc(0, size * 1.62, size * 0.16, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3
}

/** Schwingt beim Aufgehen kurz über das Ziel hinaus. */
function overshoot(t: number): number {
  return t === 0 ? 0 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2
}
