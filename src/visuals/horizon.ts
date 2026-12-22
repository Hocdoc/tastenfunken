import { drawLight } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

/** Wie schnell die Töne in die Ferne ziehen. Je größer, desto rascher werden sie klein. */
const DEPTH = 0.55
const SECONDS_VISIBLE = 9
const STARS = Array.from({ length: 150 }, (_, i) => ({
  x: (i * 0.618034) % 1,
  y: ((i * 0.754878) % 1) ** 1.3,
  size: 0.6 + ((i * 7919) % 100) / 70,
}))

/**
 * Die Töne ziehen als leuchtende Blöcke über eine Ebene zum Horizont. Dort steht eine
 * verfinsterte Sonne, deren Strahlenkranz mit jedem klingenden Ton aufflammt.
 */
export class Horizon implements Visual {
  private readonly voices = new Set<Voice>()
  private readonly dust = new Dust()
  private readonly corona = new Float32Array(128)
  private energy = 0

  noteOn(voice: Voice, { layout, floor, calm, detail, palette }: Scene): void {
    const { center, width } = keyFor(layout, voice.note)
    const count = (30 + 90 * voice.velocity) * detail * (calm ? 0.2 : 1)
    this.dust.emitMotes(palette, voice.note, center, floor, width, count, voice.velocity * 0.6, floor / 640)
  }

  draw(frame: Frame): void {
    const { ctx, time, dt, voices, width, top, floor, layout, palette, calm } = frame
    for (const voice of voices) this.voices.add(voice)
    const horizon = top + (floor - top) * 0.4
    const middle = width / 2
    const scale = (age: number) => 1 / (1 + Math.max(0, age) * DEPTH)
    const px = (x: number, s: number) => middle + (x - middle) * s
    const py = (s: number) => horizon + (floor - horizon) * s

    this.drawSky(frame, middle, horizon)

    // Boden: Linien an jedem C laufen zum Fluchtpunkt, Querlinien ziehen mit den Tönen davon.
    ctx.fillStyle = '#040308'
    ctx.fillRect(0, horizon, width, floor - horizon)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, horizon, width, floor - horizon)
    ctx.clip()
    // Die Sonne spiegelt sich auf der Ebene.
    ctx.globalCompositeOperation = 'lighter'
    const shine = 0.3 + 0.6 * this.energy
    drawLight(ctx, palette.glow(66), middle, horizon, width * 0.62, shine * 0.8, (floor - horizon) * 0.55)
    drawLight(ctx, palette.glow(46), middle - width * 0.2, horizon, width * 0.4, shine * 0.6, (floor - horizon) * 0.3)
    drawLight(ctx, palette.glow(88), middle + width * 0.2, horizon, width * 0.4, shine * 0.6, (floor - horizon) * 0.3)
    drawLight(ctx, palette.glow(74), middle, horizon, width * 0.07, shine, (floor - horizon) * 1.1)
    ctx.restore()
    ctx.lineWidth = 1
    ctx.strokeStyle = palette.color(48, 0.28)
    ctx.beginPath()
    for (const key of layout.keys) {
      if (key.note % 12) continue
      ctx.moveTo(key.x, floor)
      ctx.lineTo(px(key.x, 0.03), py(0.03))
    }
    ctx.stroke()
    for (let age = calm ? 0 : time % 0.5; age < SECONDS_VISIBLE; age += 0.5) {
      const s = scale(age)
      ctx.strokeStyle = palette.color(48, 0.3 * Math.max(0, s * 1.4 - 0.22))
      ctx.beginPath()
      ctx.moveTo(0, py(s))
      ctx.lineTo(width, py(s))
      ctx.stroke()
    }

    // Von hinten nach vorne und von außen zur Mitte, damit nahe Blöcke ferne verdecken.
    const blocks = [...this.voices]
      .filter((voice) => {
        const gone = time - (voice.released ?? time) > SECONDS_VISIBLE
        if (gone) this.voices.delete(voice)
        return !gone
      })
      .sort((a, b) => a.start - b.start || Math.abs(b.note - 64) - Math.abs(a.note - 64))
    for (const voice of blocks) {
      const key = keyFor(layout, voice.note)
      const half = Math.max(3, key.width * (key.black ? 0.5 : 0.4))
      const far = scale(time - voice.start)
      const near = Math.max(far, scale(time - (voice.released ?? time) + (voice.released === null ? 0 : 0.02)))
      const tall = (12 + 60 * voice.velocity) * (floor / 640)
      const alpha = Math.min(1, (near - 0.1) * 5)
      if (alpha <= 0) continue
      const [l1, r1, y1, h1] = [px(key.center - half, near), px(key.center + half, near), py(near), tall * near]
      const [l2, r2, y2, h2] = [px(key.center - half, far), px(key.center + half, far), py(far), tall * far]
      const quad = (...points: number[]) => {
        ctx.beginPath()
        for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!)
        ctx.closePath()
        ctx.fill()
      }

      // Lichtschein auf dem Boden
      ctx.globalCompositeOperation = 'lighter'
      const reach = (r1 - l1) * 2.6
      drawLight(ctx, palette.glow(voice.note), (l1 + r1 + l2 + r2) / 4, (y1 + y2) / 2, reach, alpha * 0.55, (y1 - y2) / 2 + reach * 0.35)
      ctx.globalCompositeOperation = 'source-over'

      ctx.globalAlpha = alpha
      const along = ctx.createLinearGradient(0, y2, 0, Math.max(y2 + 1, y1))
      along.addColorStop(0, palette.color(voice.note - 14))
      along.addColorStop(1, palette.color(voice.note))
      // Zur Mitte gewandte Seite, Oberseite, dann die Stirn
      ctx.fillStyle = palette.color(voice.note - 16, 0.75)
      if (key.center < middle) quad(r1, y1, r1, y1 - h1, r2, y2 - h2, r2, y2)
      else quad(l1, y1, l1, y1 - h1, l2, y2 - h2, l2, y2)
      ctx.fillStyle = along
      quad(l1, y1 - h1, r1, y1 - h1, r2, y2 - h2, l2, y2 - h2)
      ctx.fillStyle = voice.released === null ? '#fffbe9' : palette.color(voice.note + 10)
      quad(l1, y1, r1, y1, r1, y1 - h1, l1, y1 - h1)
      ctx.strokeStyle = palette.color(voice.note + 14, 0.8)
      ctx.lineWidth = Math.max(0.6, 1.6 * near)
      ctx.beginPath()
      ctx.moveTo(l1, y1 - h1)
      ctx.lineTo(l2, y2 - h2)
      ctx.moveTo(r1, y1 - h1)
      ctx.lineTo(r2, y2 - h2)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    ctx.globalCompositeOperation = 'lighter'
    this.dust.draw(ctx, palette, time, dt, floor / 640)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Sterne und die verfinsterte Sonne. Tiefe Töne strahlen nach links, hohe nach rechts. */
  private drawSky({ ctx, time, dt, voices, width, floor, palette, calm }: Frame, x: number, horizon: number): void {
    const target = new Float32Array(128)
    let total = 0
    for (const v of voices) {
      target[v.note] = Math.max(target[v.note]!, v.level * (v.ended === null ? 1 : 0.4))
      total += v.level * 0.3
    }
    this.energy += (Math.min(1, total) - this.energy) * (1 - Math.exp(-dt * 4))

    for (const [i, star] of STARS.entries()) {
      ctx.fillStyle = `rgba(255, 246, 228, ${0.25 + 0.3 * (calm ? 1 : Math.sin(time * 0.9 + i * 1.7) ** 2)})`
      ctx.fillRect(star.x * width, star.y * horizon, star.size, star.size)
    }

    const radius = Math.min(width * 0.12, horizon * 0.36)
    const y = horizon - radius * 0.72
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, width, horizon)
    ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    const base = 0.35 + 0.65 * this.energy
    drawLight(ctx, palette.glow(40), x - radius * 0.7, y, radius * 4.2, base * 0.7)
    drawLight(ctx, palette.glow(66), x, y, radius * 4.6, base * 0.8)
    drawLight(ctx, palette.glow(92), x + radius * 0.7, y, radius * 4.2, base * 0.7)
    for (let note = 21; note <= 108; note++) {
      const now = this.corona[note]!
      const goal = target[note]!
      const light = (this.corona[note] = now + (goal - now) * (1 - Math.exp(-dt / (goal > now ? 0.05 : 0.7))))
      if (light < 0.02) continue
      const angle = Math.PI * (1.04 + (0.92 * (note - 21)) / 87)
      const length = radius * (1.2 + 2.6 * light)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      drawLight(ctx, palette.glow(note), radius + length * 0.25, 0, length, light, radius * 0.28)
      drawLight(ctx, palette.glow(note + 14), radius, 0, length * 0.7, light * 0.8, radius * 0.08)
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'source-over'

    // Schmaler Lichtrand um die schwarze Scheibe
    const rim = ctx.createLinearGradient(x - radius, 0, x + radius, 0)
    for (let i = 0; i <= 4; i++) rim.addColorStop(i / 4, palette.color(40 + i * 14))
    ctx.fillStyle = '#020104'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = rim
    for (const [w, a] of [
      [radius * 0.12, 0.16],
      [radius * 0.05, 0.4],
      [radius * 0.018, 1],
    ] as const) {
      ctx.lineWidth = w
      ctx.globalAlpha = a * (0.55 + 0.45 * this.energy)
      ctx.stroke()
    }
    ctx.restore()

    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.glow(66), x, horizon, width * 0.5, 0.35 + 0.5 * this.energy, floor * 0.05)
    ctx.globalCompositeOperation = 'source-over'
  }
}
