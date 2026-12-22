import { ACCENT, drawLight } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

interface Rocket {
  note: number
  velocity: number
  x: number
  drift: number
  apex: number
  age: number
  life: number
}

interface Star {
  note: number
  x: number
  y: number
  vx: number
  vy: number
  /** Voriger Ort des Schweifs, folgt dem Stern verzögert */
  tailX: number
  tailY: number
  age: number
  life: number
  size: number
  drag: number
  fall: number
  glitter: boolean
}

interface Flash {
  note: number
  x: number
  y: number
  size: number
  age: number
}

const MAX_STARS = 2200

/**
 * Jeder Anschlag startet eine Rakete, je fester, desto höher und größer. Tiefe Töne fallen
 * als goldener Regen, mittlere platzen als Kugeln, hohe als funkelnde Ringe.
 */
export class Fireworks implements Visual {
  private rockets: Rocket[] = []
  private stars: Star[] = []
  private flashes: Flash[] = []
  private readonly dust = new Dust()

  noteOn(voice: Voice, scene: Scene): void {
    const { layout, floor, top, calm, detail, palette } = scene
    const { center, width } = keyFor(layout, voice.note)
    const height = 0.38 + 0.5 * voice.velocity + (Math.random() - 0.5) * 0.12
    this.rockets.push({
      note: voice.note,
      velocity: voice.velocity,
      x: center,
      drift: (scene.width / 2 - center) * 0.12 + (Math.random() - 0.5) * scene.width * 0.04,
      apex: floor - (floor - top) * Math.min(0.92, height),
      age: 0,
      life: 0.38 + 0.2 * voice.velocity,
    })
    this.dust.emitMotes(palette, voice.note, center, floor, width, 40 * voice.velocity * detail * (calm ? 0.2 : 1), voice.velocity * 0.5, floor / 640)
  }

  draw({ ctx, time, dt, voices, layout, floor, width, calm, detail, palette }: Frame): void {
    const unit = Math.min(floor / 640, width / 700)
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'

    for (const flash of this.flashes) {
      flash.age += dt
      // Weiches Aufleuchten statt Blitz, das schont die Augen.
      const light = Math.min(1, flash.age / 0.05) * Math.exp(-flash.age * 3.2)
      drawLight(ctx, palette.glow(flash.note), flash.x, flash.y, flash.size * 3.2, light * (calm ? 0.35 : 0.75))
      // Der Schein färbt auch den Boden.
      drawLight(ctx, palette.glow(flash.note), flash.x, floor, flash.size * 4, light * 0.5, floor * 0.07)
    }
    this.flashes = this.flashes.filter((f) => f.age < 1.6)

    for (const rocket of this.rockets) {
      const at = (age: number) => {
        const t = Math.max(0, age / rocket.life)
        const ease = 1 - (1 - t) ** 2.2
        return { x: rocket.x + rocket.drift * ease, y: floor + (rocket.apex - floor) * ease }
      }
      rocket.age = Math.min(rocket.life, rocket.age + dt)
      const head = at(rocket.age)
      let before = head
      for (let i = 1; i <= 12; i++) {
        const next = at(rocket.age - i * 0.014)
        ctx.globalAlpha = (1 - i / 13) ** 1.5
        ctx.strokeStyle = i < 4 ? '#fff6dc' : palette.color(rocket.note)
        ctx.lineWidth = (3.4 - i * 0.22) * unit
        ctx.beginPath()
        ctx.moveTo(before.x, before.y)
        ctx.lineTo(next.x, next.y)
        ctx.stroke()
        before = next
      }
      drawLight(ctx, palette.glow(rocket.note), head.x, head.y, 26 * unit, 0.9)
      if (rocket.age >= rocket.life) this.burst(rocket, head.x, head.y, unit, detail * (calm ? 0.35 : 1), palette.vary(rocket.note, 0.3))
    }
    this.rockets = this.rockets.filter((r) => r.age < r.life)

    for (const s of this.stars) {
      s.age += dt
      const left = 1 - s.age / s.life
      if (left <= 0) continue
      const drag = Math.exp(-dt * s.drag)
      s.vx *= drag
      s.vy = s.vy * drag + s.fall * unit * dt
      s.x += s.vx * dt
      s.y += s.vy * dt
      const follow = 1 - Math.exp(-dt * 9)
      s.tailX += (s.x - s.tailX) * follow
      s.tailY += (s.y - s.tailY) * follow
      if (s.y > floor) continue
      const twinkle = s.glitter && left < 0.6 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 9 + s.size * 40)) : 1
      const light = Math.min(1, left * 1.7) * twinkle
      ctx.strokeStyle = palette.color(s.note)
      ctx.globalAlpha = light * 0.55
      ctx.lineWidth = s.size * (0.5 + 0.5 * left)
      ctx.beginPath()
      ctx.moveTo(s.tailX, s.tailY)
      ctx.lineTo(s.x, s.y)
      ctx.stroke()
      const r = s.size * 2.7 * (0.55 + 0.45 * left)
      ctx.globalAlpha = light
      ctx.drawImage(palette.ember(s.note), s.x - r, s.y - r, r * 2, r * 2)
    }
    this.stars = this.stars.filter((s) => s.age < s.life && s.y <= floor)

    // Gehaltene Tasten sprühen als kleine Fontäne weiter.
    for (const voice of voices) {
      if (voice.released !== null) continue
      const expected = dt * detail * (calm ? 5 : 70 * voice.level)
      const count = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0)
      const { center, width: keyWidth } = keyFor(layout, voice.note)
      this.dust.emitMotes(palette, voice.note, center, floor, keyWidth * 0.5, count, 0.55, unit)
    }
    this.dust.draw(ctx, palette, time, dt, unit)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private burst({ note, velocity }: Rocket, x: number, y: number, unit: number, amount: number, second: number): void {
    const kind = note < 52 ? 'willow' : note < 74 ? 'ball' : 'ring'
    const reach = (110 + 210 * velocity) * unit
    const count = Math.round((kind === 'ring' ? 60 : 90) * (0.5 + velocity) * amount)
    this.flashes.push({ note, x, y, size: reach * 0.7, age: 0 })
    const tilt = Math.random() * Math.PI
    const drag = kind === 'willow' ? 1.5 : 2.3
    for (let i = 0; i < count && this.stars.length < MAX_STARS; i++) {
      const angle = (i / count) * Math.PI * 2
      let dx: number
      let dy: number
      let core = false
      if (kind === 'ring') {
        // Zwei gekippte Ringe
        const inner = i % 3 === 0
        const [a, b] = [Math.cos(angle) * (inner ? 0.5 : 1), Math.sin(angle) * (inner ? 0.5 : 0.42)]
        dx = a * Math.cos(tilt) - b * Math.sin(tilt)
        dy = a * Math.sin(tilt) + b * Math.cos(tilt)
        core = inner
      } else {
        // Gleichmäßig auf einer Kugel verteilt, von der Seite gesehen
        const z = 1 - (2 * (i + 0.5)) / count
        const flat = Math.sqrt(1 - z * z)
        core = kind === 'ball' && i % 4 === 0
        dx = flat * Math.cos(i * 2.399963) * (core ? 0.45 : 1)
        dy = z * (core ? 0.45 : 1)
      }
      const speed = reach * drag * (0.92 + Math.random() * 0.16)
      this.stars.push({
        note: core ? second : kind === 'willow' && i % 5 === 0 ? ACCENT : note + (i % 9) - 4,
        x,
        y,
        tailX: x,
        tailY: y,
        vx: dx * speed,
        vy: dy * speed - 30 * unit,
        age: 0,
        life: (kind === 'willow' ? 2.2 : 1.3) * (0.75 + 0.5 * Math.random()),
        size: (1.5 + Math.random() * 1.5) * Math.max(0.7, unit),
        drag,
        fall: kind === 'willow' ? 190 : 90,
        glitter: kind !== 'ball' || i % 3 === 0,
      })
    }
  }
}
