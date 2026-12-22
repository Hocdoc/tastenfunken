import { drawLight } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

interface Lantern {
  voice: Voice
  x: number
  /** Eigener Rhythmus beim Schaukeln und Flackern */
  phase: number
  age: number
}

const LIFE = 13
const MAX_LANTERNS = 90
const STARS = Array.from({ length: 130 }, (_, i) => ({ x: (i * 0.618034) % 1, y: ((i * 0.754878) % 1) ** 1.2, size: 0.6 + ((i * 7919) % 100) / 80 }))

/** Jeder Ton lässt eine Himmelslaterne über einem stillen See aufsteigen. Ihr Licht glitzert auf dem Wasser. */
export class Lanterns implements Visual {
  private lanterns: Lantern[] = []
  private readonly dust = new Dust()

  noteOn(voice: Voice, { layout, floor, detail, calm, palette }: Scene): void {
    const { center, width } = keyFor(layout, voice.note)
    this.lanterns.push({ voice, x: center, phase: Math.random() * 10, age: 0 })
    if (this.lanterns.length > MAX_LANTERNS) this.lanterns.shift()
    this.dust.emitMotes(palette, voice.note, center, floor, width, 26 * voice.velocity * detail * (calm ? 0.2 : 1), 0.35, floor / 640)
  }

  draw(frame: Frame): void {
    const { ctx, time, dt, width, top, floor, palette, calm, detail } = frame
    const shore = top + (floor - top) * 0.7
    const water = floor - shore
    const unit = Math.min(floor / 640, width / 800)
    const middle = width / 2

    this.drawScenery(frame, shore)

    const placed = this.lanterns.map((lantern) => {
      lantern.age += dt
      const { voice, age, phase } = lantern
      const s = 1 / (1 + age * 0.3)
      const drift = calm ? 0 : Math.sin(time * 0.5 + phase) * 14 * unit * Math.min(1, age)
      const x = middle + (lantern.x - middle) * (0.35 + 0.65 * s) + drift
      const ground = shore + water * s
      const y = ground - age * water * 0.95 * s - 6 * unit
      const size = (15 + 21 * voice.velocity) * unit * (0.28 + 0.72 * s) * Math.min(1, 0.35 + age * 2.2)
      // Solange der Ton klingt, brennt die Flamme hell, danach glimmt sie weiter.
      const flame = 0.5 + 0.5 * voice.level + (calm ? 0 : 0.06 * Math.sin(time * 7 + phase * 5))
      const light = flame * Math.min(1, (LIFE - age) / 3)
      return { voice, x, y, ground, size, light, age, tilt: calm ? 0 : Math.sin(time * 0.9 + phase) * 0.09, s }
    })
    this.lanterns = this.lanterns.filter((l) => l.age < LIFE)

    // Glitzerspur jeder Laterne auf dem Wasser und Ringe an der Stelle, wo sie abhob
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, shore, width, water)
    ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    const glints = Math.max(4, Math.round(11 * detail))
    for (const { voice, x, size, light, age } of placed) {
      const glow = palette.glow(voice.note)
      drawLight(ctx, glow, x, shore + water * 0.45, size * 2.6, light * 0.4, water * 0.75)
      for (let i = 0; i < glints; i++) {
        const t = (i + 0.5) / glints
        const wave = calm ? 0 : Math.sin(time * 1.9 + i * 2.1 + x * 0.02) * (3 + 11 * t) * unit
        drawLight(ctx, glow, x + wave, shore + water * t, size * (0.7 + 1.5 * t), light * (0.85 - 0.5 * t), (1.6 + 2.6 * t) * unit)
      }
      if (age > 2.6) continue
      ctx.strokeStyle = palette.color(voice.note)
      for (let ring = 0; ring < 3; ring++) {
        const t = age / 2.6 - ring * 0.14
        if (t <= 0) continue
        ctx.globalAlpha = (1 - age / 2.6) * (1 - t) * 0.8
        ctx.lineWidth = 1.6 * unit
        ctx.beginPath()
        ctx.ellipse(x, floor - water * 0.16, (12 + 190 * t * (0.5 + voice.velocity)) * unit, (3 + 40 * t * (0.5 + voice.velocity)) * unit, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.restore()

    // Ferne zuerst
    for (const lantern of placed.sort((a, b) => a.s - b.s)) this.drawLantern(ctx, frame, lantern)

    ctx.globalCompositeOperation = 'lighter'
    this.dust.draw(ctx, palette, time, dt, unit)
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawLantern(
    ctx: CanvasRenderingContext2D,
    { palette }: Frame,
    { voice, x, y, size, light, tilt }: { voice: Voice; x: number; y: number; size: number; light: number; tilt: number },
  ): void {
    if (light <= 0) return
    const alpha = Math.min(1, light * 1.5)
    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.glow(voice.note), x, y, size * 4.6, light * 0.8)
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)
    ctx.globalAlpha = alpha
    // Papier: unten am Feuer fast weiß, oben in der Farbe des Tons
    const paper = ctx.createLinearGradient(0, size, 0, -size * 1.2)
    paper.addColorStop(0, '#fff8e2')
    paper.addColorStop(0.3, palette.color(voice.note + 10))
    paper.addColorStop(1, palette.color(voice.note - 10))
    ctx.fillStyle = paper
    ctx.beginPath()
    ctx.moveTo(-size * 0.52, size)
    ctx.bezierCurveTo(-size * 0.75, size * 0.2, -size * 0.95, -size * 0.5, -size * 0.6, -size)
    ctx.quadraticCurveTo(0, -size * 1.45, size * 0.6, -size)
    ctx.bezierCurveTo(size * 0.95, -size * 0.5, size * 0.75, size * 0.2, size * 0.52, size)
    ctx.closePath()
    ctx.fill()
    if (size > 7) {
      // Rippen und Ring geben dem Papier Form.
      ctx.strokeStyle = palette.color(voice.note - 22, 0.4)
      ctx.lineWidth = Math.max(0.6, size * 0.045)
      ctx.beginPath()
      for (const side of [-1, 1]) {
        ctx.moveTo(side * size * 0.18, size)
        ctx.quadraticCurveTo(side * size * 0.36, -size * 0.2, side * size * 0.2, -size * 1.18)
      }
      ctx.stroke()
      ctx.fillStyle = palette.color(voice.note - 26)
      ctx.fillRect(-size * 0.54, size * 0.95, size * 1.08, size * 0.11)
    }
    ctx.restore()
    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.ember(voice.note + 12), x, y + size * 0.55, size * 0.85, light * 0.9)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Sternenhimmel, Berge und das dunkle Wasser davor */
  private drawScenery({ ctx, time, width, floor, palette, calm }: Frame, shore: number): void {
    const sky = ctx.createLinearGradient(0, 0, 0, shore)
    sky.addColorStop(0, 'rgba(3, 3, 10, 1)')
    sky.addColorStop(1, palette.color(44, 0.11))
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, width, shore)
    for (const [i, star] of STARS.entries()) {
      ctx.fillStyle = `rgba(255, 246, 228, ${0.2 + 0.35 * (calm ? 0.6 : Math.sin(time * 0.8 + i * 1.7) ** 2)})`
      ctx.fillRect(star.x * width, star.y * shore, star.size, star.size)
    }
    const lake = ctx.createLinearGradient(0, shore, 0, floor)
    lake.addColorStop(0, palette.color(44, 0.1))
    lake.addColorStop(1, 'rgba(3, 3, 9, 1)')
    ctx.fillStyle = '#030309'
    ctx.fillRect(0, shore, width, floor - shore)
    ctx.fillStyle = lake
    ctx.fillRect(0, shore, width, floor - shore)
    for (const [rise, waves, tint] of [
      [0.2, 5.2, 0.13],
      [0.11, 8.7, 0.05],
    ] as const) {
      const ridge = (x: number) => {
        const t = x / width
        return shore * rise * (0.55 + 0.25 * Math.sin(t * waves + rise * 30) + 0.14 * Math.sin(t * waves * 2.7 + 1) + 0.05 * Math.sin(t * waves * 7))
      }
      for (const [side, alpha] of [
        [-1, 1],
        [0.45, 0.5],
      ] as const) {
        ctx.beginPath()
        ctx.moveTo(0, shore)
        for (let x = 0; x <= width + 12; x += 12) ctx.lineTo(x, shore + side * ridge(x))
        ctx.lineTo(width + 12, shore)
        ctx.globalAlpha = alpha
        ctx.fillStyle = '#06060d'
        ctx.fill()
        ctx.fillStyle = palette.color(42, tint)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }
}
