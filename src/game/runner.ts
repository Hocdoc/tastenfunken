import { drawLight, type Palette } from '../color'

export interface Pose {
  x: number
  /** Mitte des Körpers */
  y: number
  radius: number
  /** Senkrechtes Tempo in Pixeln je Sekunde, nach oben positiv */
  climb: number
  onGround: boolean
  /** 1 direkt nach der Landung, dann rasch 0 */
  squash: number
  /** 1 direkt nach einem Fehler, dann rasch 0 */
  shock: number
  /** Farbnummer des Lichts */
  note: number
  /** Leuchten der Welt, 0 bis 1 */
  glow: number
}

/** Die Spielfigur: ein kleiner Funke mit Augen, Beinen und Flammenschopf. */
export function drawRunner(ctx: CanvasRenderingContext2D, palette: Palette, pose: Pose, time: number): void {
  const { x, y, radius: r, climb, onGround, squash, shock, note, glow } = pose
  ctx.globalCompositeOperation = 'lighter'
  drawLight(ctx, palette.glow(note), x, y, r * (4 + glow * 3), 0.55 + glow * 0.45)
  ctx.globalCompositeOperation = 'source-over'

  ctx.save()
  ctx.translate(x, y + r)
  const stretch = Math.max(-0.18, Math.min(0.22, climb / 4000)) - squash * 0.3
  ctx.scale(1 - stretch * 0.8, 1 + stretch)
  ctx.translate(0, -r)

  // Beine: auf dem Boden laufen sie, in der Luft baumeln sie.
  ctx.strokeStyle = palette.color(note - 10)
  ctx.lineWidth = r * 0.24
  ctx.lineCap = 'round'
  for (const side of [0, Math.PI]) {
    const swing = onGround ? Math.sin(time * 17 + side) : 0.35 + Math.sin(time * 5 + side) * 0.3
    const lift = onGround ? Math.max(0, Math.cos(time * 17 + side)) * 0.28 : 0.1
    ctx.beginPath()
    ctx.moveTo(swing * r * 0.15, r * 0.5)
    ctx.lineTo(swing * r * 0.62, r * (1 - lift))
    ctx.stroke()
  }

  // Der Schopf weht nach hinten.
  const sway = Math.sin(time * 9) * 0.12 - climb / 5000
  const flame = ctx.createLinearGradient(0, 0, -r * 1.5, -r * 1.3)
  flame.addColorStop(0, palette.color(note + 12))
  flame.addColorStop(1, palette.color(note - 14, 0.15))
  ctx.fillStyle = flame
  ctx.beginPath()
  ctx.moveTo(r * 0.55, -r * 0.45)
  ctx.quadraticCurveTo(r * 0.1, -r * 1.5, -r * 0.7, -r * (1.65 - sway))
  ctx.quadraticCurveTo(-r * 0.5, -r * 1.15, -r * 0.75, -r * 0.95)
  ctx.quadraticCurveTo(-r * 1.2, -r * 1.05, -r * 1.55, -r * (0.8 - sway))
  ctx.quadraticCurveTo(-r * 1.1, -r * 0.4, -r * 0.75, r * 0.15)
  ctx.closePath()
  ctx.fill()

  const body = ctx.createRadialGradient(r * 0.2, -r * 0.15, 0, 0, 0, r * 0.85)
  body.addColorStop(0, '#fffdf2')
  body.addColorStop(0.55, '#fff0c4')
  body.addColorStop(1, palette.color(note))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2)
  ctx.fill()

  // Augen: schauen in Sprungrichtung, blinzeln und werden bei Fehlern groß.
  const blink = shock < 0.1 && time % 3.7 < 0.12 ? 0.12 : 1
  const look = Math.max(-0.12, Math.min(0.12, -climb / 4000)) * r
  ctx.fillStyle = '#1c1014'
  for (const eye of [0.12, 0.52]) {
    ctx.beginPath()
    ctx.ellipse(r * eye, -r * 0.1 + look, r * (0.1 + shock * 0.05), r * (0.19 + shock * 0.07) * blink, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = '#1c1014'
  ctx.lineWidth = r * 0.09
  ctx.beginPath()
  if (shock > 0.1) ctx.arc(r * 0.33, r * 0.4, r * 0.1, 0, Math.PI * 2)
  else ctx.arc(r * 0.33, r * 0.16, r * 0.2, 0.25 * Math.PI, 0.75 * Math.PI)
  ctx.stroke()
  ctx.restore()
}
