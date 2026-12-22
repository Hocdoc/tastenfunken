import { drawLight } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import type { Frame, Scene, Visual } from './visual'

interface Star {
  note: number
  fromX: number
  /** Bahn um die Mitte, Halbmesser als Anteil der Galaxie */
  orbit: number
  angle: number
  lift: number
  age: number
  life: number
  size: number
}

interface Nova {
  note: number
  orbit: number
  angle: number
  age: number
  power: number
}

const MAX_STARS = 1200
const FLIGHT = 0.95
const TILT = 0.4
const ARMS = 3
const FIELD = Array.from({ length: 560 }, (_, i) => {
  const orbit = 0.05 + 0.98 * scatter(i) ** 0.6
  const noise = scatter(i + 5000)
  return {
    orbit,
    // Logarithmische Spiralarme mit etwas Streuung
    angle: ((i % ARMS) / ARMS) * Math.PI * 2 + Math.log(orbit + 0.12) * 2.6 + (noise + scatter(i + 9000) - 1) * (0.75 + 0.6 * (1 - orbit)),
    size: 0.7 + noise * 1.5,
    twinkle: i * 1.7,
  }
})

/** Jeder Anschlag schleudert Sterne in eine drehende Spiralgalaxie, tiefe Töne nach innen, hohe nach außen. */
export class Galaxy implements Visual {
  private stars: Star[] = []
  private novas: Nova[] = []
  private turn = 0
  private energy = 0

  noteOn(voice: Voice, scene: Scene): void {
    const { layout, width, detail, calm } = scene
    const { center } = keyFor(layout, voice.note)
    const orbit = 0.16 + 0.78 * Math.min(1, Math.max(0, (voice.note - 33) / 66))
    // Die Sterne landen ungefähr über der Taste und kreisen von dort weiter.
    const side = Math.max(-0.95, Math.min(0.95, (center - width / 2) / (this.radius(scene) * orbit)))
    const angle = (Math.random() < 0.6 ? 1 : -1) * Math.acos(side) - this.turn / orbit ** 0.5
    this.novas.push({ note: voice.note, orbit, angle, age: 0, power: voice.velocity })
    const count = (16 + 60 * voice.velocity) * detail * (calm ? 0.4 : 1)
    for (let i = 0; i < count && this.stars.length < MAX_STARS; i++) {
      const spread = (Math.random() + Math.random() - 1) * 1.1
      this.stars.push({
        note: scene.palette.vary(voice.note, 0.08),
        fromX: center,
        orbit: Math.max(0.06, orbit * (1 + (Math.random() + Math.random() - 1) * 0.3)),
        angle: angle + spread,
        lift: (Math.random() - 0.5) * 0.1,
        age: -Math.random() * 0.25,
        life: 5 + Math.random() * 5,
        size: 1.1 + Math.random() ** 2 * 2.9,
      })
    }
  }

  draw({ ctx, time, dt, voices, layout, floor, calm, detail, palette, ...scene }: Frame): void {
    const radius = this.radius({ ...scene, floor })
    const x = scene.width / 2
    const y = scene.top + (floor - scene.top) * 0.45
    const level = Math.min(1, voices.reduce((sum, v) => sum + v.level, 0) * 0.3)
    this.energy += (level - this.energy) * (1 - Math.exp(-dt * 4))
    this.turn += dt * (calm ? 0.04 : 0.13 + 0.12 * this.energy)
    const place = (orbit: number, angle: number, lift = 0) => {
      const a = angle + this.turn / orbit ** 0.5
      const depth = Math.sin(a)
      return { x: x + Math.cos(a) * orbit * radius, y: y + depth * orbit * radius * TILT + lift * radius, near: 0.75 + 0.35 * depth }
    }

    ctx.globalCompositeOperation = 'lighter'
    // Leuchtender Staub der Scheibe
    drawLight(ctx, palette.glow(44), x, y, radius * 1.15, 0.4 + 0.3 * this.energy, radius * 0.5)
    drawLight(ctx, palette.glow(60), x, y, radius * 0.75, 0.4 + 0.4 * this.energy, radius * 0.34)
    for (let i = 0; i < FIELD.length * (0.4 + 0.6 * detail); i++) {
      const star = FIELD[i]!
      const p = place(star.orbit, star.angle)
      const size = star.size * p.near * (0.7 + star.size * 0.3) * 2
      ctx.globalAlpha = (0.22 + 0.3 * this.energy) * (calm ? 0.8 : 0.65 + 0.35 * Math.sin(time * 1.3 + star.twinkle))
      ctx.drawImage(palette.ember(36 + star.orbit * 58), p.x - size, p.y - size, size * 2, size * 2)
    }

    for (const nova of this.novas) {
      nova.age += dt
      const since = nova.age - FLIGHT
      if (since < 0) continue
      const p = place(nova.orbit, nova.angle)
      drawLight(ctx, palette.glow(nova.note), p.x, p.y, radius * (0.16 + 0.3 * nova.power), Math.min(1, since / 0.08) * Math.exp(-since * 2.2) * (calm ? 0.5 : 0.95))
    }
    this.novas = this.novas.filter((n) => n.age < 4)

    ctx.lineCap = 'round'
    for (const star of this.stars) {
      star.age += dt
      if (star.age < 0) continue
      const left = 1 - star.age / star.life
      if (left <= 0) continue
      const goal = place(star.orbit, star.angle, star.lift)
      let px = goal.x
      let py = goal.y
      const t = star.age / FLIGHT
      if (t < 1) {
        // Bogenförmiger Flug von der Taste auf die Umlaufbahn
        const at = (raw: number) => {
          const e = 1 - (1 - Math.max(0, raw)) ** 2.6
          return [star.fromX + (goal.x - star.fromX) * e ** 1.6, floor + (goal.y - floor) * e] as const
        }
        ;[px, py] = at(t)
        const [bx, by] = at(t - 0.09)
        ctx.strokeStyle = palette.color(star.note)
        ctx.globalAlpha = 0.5 * (1 - t)
        ctx.lineWidth = star.size * 0.8
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(px, py)
        ctx.stroke()
      }
      const size = star.size * 2.7 * goal.near
      ctx.globalAlpha = 0.75 * Math.min(1, left * 2) * (calm ? 0.9 : 0.75 + 0.25 * Math.sin(time * 5 + star.size * 50))
      ctx.drawImage(palette.ember(star.note), px - size, py - size, size * 2, size * 2)
    }
    this.stars = this.stars.filter((s) => s.age < s.life)

    // Heller Kern, der mit der Musik pulsiert
    drawLight(ctx, palette.glow(72), x, y, radius * (0.26 + 0.1 * this.energy), 0.6, radius * (0.15 + 0.05 * this.energy))
    drawLight(ctx, palette.ember(80), x, y, radius * (0.09 + 0.04 * this.energy), 0.8, radius * (0.065 + 0.025 * this.energy))
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private radius({ width, top, floor }: Pick<Scene, 'width' | 'top' | 'floor'>): number {
    return Math.min(width * 0.47, (floor - top) * 1.05)
  }
}

/** Fester Zufall zwischen 0 und 1, damit die Galaxie immer gleich aussieht. */
function scatter(i: number): number {
  const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453
  return x - Math.floor(x)
}
