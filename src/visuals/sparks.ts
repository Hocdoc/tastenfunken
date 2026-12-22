import { EMBER } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import type { Frame, Scene, Visual } from './visual'

interface Spark {
  note: number
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
}

const MAX_SPARKS = 1800
/** Länge der Leuchtspur in Sekunden Flugzeit */
const STREAK = 0.05

/** Jeder Anschlag schlägt Funken. Fester Anschlag: mehr Funken, höherer Flug. */
export class Sparks implements Visual {
  readonly palette = EMBER
  private sparks: Spark[] = []

  noteOn(voice: Voice, scene: Scene): void {
    const count = 24 + 110 * voice.velocity ** 1.5
    this.emit(voice, scene, count * scene.detail * (scene.calm ? 0.25 : 1), 1)
  }

  draw({ ctx, dt, voices, ...scene }: Frame): void {
    const { floor, calm } = scene
    const gravity = floor * 0.9

    ctx.globalCompositeOperation = 'lighter'
    for (const voice of voices) {
      // Solange die Taste liegt, glimmt der Ton nach und wirft einzelne Funken.
      if (!calm && voice.released === null && Math.random() < voice.level * scene.detail * dt * 40) {
        this.emit(voice, scene, 1, 0.45)
      }
    }

    const drag = Math.exp(-dt * 0.4)
    ctx.lineCap = 'round'
    for (const s of this.sparks) {
      s.age += dt
      s.vx *= drag
      s.vy = s.vy * drag + gravity * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      if (s.y > floor && s.vy > 0) {
        s.y = floor
        s.vy *= -0.32
        s.vx *= 0.7
      }
      const left = 1 - s.age / s.life
      if (left <= 0) continue
      // Frisch geschlagene Funken sind weißglühend und nehmen dann die Farbe des Tons an.
      ctx.strokeStyle = s.age < 0.09 ? '#fff8e8' : this.palette.color(s.note)
      const thickness = s.size * (0.4 + 0.6 * left)
      const bright = Math.min(1, left * 1.6)
      ctx.beginPath()
      ctx.moveTo(s.x, s.y)
      ctx.lineTo(s.x - s.vx * STREAK, s.y - s.vy * STREAK)
      ctx.globalAlpha = bright * 0.22
      ctx.lineWidth = thickness * 4
      ctx.stroke()
      ctx.globalAlpha = bright
      ctx.lineWidth = thickness
      ctx.stroke()
      const head = thickness * 3.2
      ctx.drawImage(this.palette.ember(s.note), s.x - head, s.y - head, head * 2, head * 2)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    this.sparks = this.sparks.filter((s) => s.age < s.life)
  }

  private emit(voice: Voice, scene: Scene, count: number, power: number): void {
    const key = keyFor(scene.layout, voice.note)
    const free = MAX_SPARKS - this.sparks.length
    for (let i = 0; i < Math.min(count, free); i++) {
      const reach = (0.2 + 0.95 * voice.velocity) * power * (0.15 + 0.85 * Math.random())
      const speed = Math.sqrt(2 * scene.floor * 0.9 * scene.floor * reach)
      const angle = (Math.random() - 0.5) * (0.35 + 0.5 * Math.random())
      this.sparks.push({
        note: voice.note,
        x: key.center + (Math.random() - 0.5) * key.width * 0.6,
        y: scene.floor,
        vx: Math.sin(angle) * speed,
        vy: -Math.cos(angle) * speed,
        age: 0,
        life: 0.7 + Math.random() * 1.9,
        size: 1.2 + Math.random() * 2,
      })
    }
  }
}
