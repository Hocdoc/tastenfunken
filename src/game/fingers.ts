import type { Palette } from '../color'
import { FONT } from './keyboard'

/** Fingersatz der rechten Hand: 1 Daumen bis 5 kleiner Finger */
export type Finger = 1 | 2 | 3 | 4 | 5

/** Heller Punkt mit der Nummer des Fingers */
export function drawFinger(ctx: CanvasRenderingContext2D, finger: Finger, x: number, y: number, radius: number): void {
  ctx.fillStyle = '#fff8e6'
  ctx.strokeStyle = '#140b12'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#140b12'
  ctx.font = `800 ${radius * 1.5}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(finger), x, y + radius * 0.1)
}

/** Ansatz am Handrücken, Richtung und Länge je Finger, in Teilen der Handhöhe */
const SHAPES = [
  { x: -0.25, y: 0.74, angle: -0.85, length: 0.36 },
  { x: -0.19, y: 0.5, angle: -0.16, length: 0.36 },
  { x: -0.03, y: 0.47, angle: -0.03, length: 0.41 },
  { x: 0.13, y: 0.5, angle: 0.1, length: 0.36 },
  { x: 0.26, y: 0.58, angle: 0.28, length: 0.27 },
]

/** Rechte Hand von oben. Die Finger, die spielen sollen, leuchten. */
export function drawHand(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  lit: ReadonlyMap<Finger, number>,
  x: number,
  top: number,
  height: number,
): void {
  const idle = '#4a4053'
  const thick = height * 0.14
  ctx.lineCap = 'round'
  ctx.fillStyle = idle
  ctx.beginPath()
  ctx.roundRect(x - height * 0.26, top + height * 0.48, height * 0.59, height * 0.48, height * 0.17)
  ctx.fill()
  SHAPES.forEach((shape, i) => {
    const finger = (i + 1) as Finger
    const color = lit.get(finger)
    const fromX = x + shape.x * height
    const fromY = top + shape.y * height
    const tipX = fromX + Math.sin(shape.angle) * shape.length * height
    const tipY = fromY - Math.cos(shape.angle) * shape.length * height
    ctx.strokeStyle = color === undefined ? idle : palette.color(color)
    ctx.lineWidth = thick
    ctx.beginPath()
    ctx.moveTo(fromX, fromY)
    ctx.lineTo(tipX, tipY)
    ctx.stroke()
    ctx.fillStyle = color === undefined ? '#d8cfc4' : '#140b12'
    ctx.font = `800 ${thick * 0.85}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(finger), tipX, tipY + thick * 0.05)
  })
}
