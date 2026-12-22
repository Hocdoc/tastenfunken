import { ACCENT, type Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Voice } from '../voices'
import { Dust } from './dust'
import type { Frame, Scene, Visual } from './visual'

interface Puff {
  note: number
  x: number
  y: number
  vx: number
  vy: number
  size: number
  grow: number
  turn: number
  spin: number
  age: number
  life: number
  strength: number
  shape: number
}

const MAX_PUFFS = 240
const SHAPES = 3
/** Der Nebel ist weich, dafür genügt ein Fünftel der Auflösung. Das hält ihn auch auf Handys schnell. */
const SHRINK = 5

const sprites = new WeakMap<Palette, Map<number, HTMLCanvasElement>>()

/** Wolkenfetzen aus vielen überlagerten Flecken. Ein runder Lichthof sähe nach Lampe aus, nicht nach Nebel. */
function cloud(palette: Palette, note: number, shape: number): HTMLCanvasElement {
  let known = sprites.get(palette)
  if (!known) sprites.set(palette, (known = new Map()))
  const tone = note === ACCENT ? ACCENT : Math.round(note / 4) * 4
  const id = tone * SHAPES + shape
  let sprite = known.get(id)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = sprite.height = 128
    const ctx = sprite.getContext('2d')!
    const random = (i: number) => {
      const x = Math.sin((i + shape * 91) * 12.9898) * 43758.5453
      return x - Math.floor(x)
    }
    for (let i = 0; i < 34; i++) {
      const angle = random(i) * Math.PI * 2
      const distance = random(i + 100) ** 0.7 * 40
      const [x, y] = [64 + Math.cos(angle) * distance, 64 + Math.sin(angle) * distance]
      const r = 7 + random(i + 200) * 17
      const blob = ctx.createRadialGradient(x, y, 0, x, y, r)
      const color = tone === ACCENT ? ACCENT : tone + (random(i + 300) - 0.5) * 26
      blob.addColorStop(0, palette.color(color, 0.2))
      blob.addColorStop(1, palette.color(color, 0))
      ctx.fillStyle = blob
      ctx.fillRect(0, 0, 128, 128)
    }
    known.set(id, sprite)
  }
  return sprite
}

/** Farbiger Nebel quillt aus den Tasten, verwirbelt und mischt sich wie Tinte in Wasser. */
export class Nebula implements Visual {
  private puffs: Puff[] = []
  private readonly dust = new Dust()
  private readonly layer = document.createElement('canvas')
  private readonly soft = this.layer.getContext('2d')!

  noteOn(voice: Voice, scene: Scene): void {
    const { layout, floor, detail, calm, palette } = scene
    this.emit(voice, scene, Math.round((6 + 10 * voice.velocity) * (0.4 + 0.6 * detail)), 1)
    const { center, width } = keyFor(layout, voice.note)
    this.dust.emitMotes(palette, voice.note, center, floor, width, (20 + 70 * voice.velocity) * detail * (calm ? 0.2 : 1), voice.velocity * 0.8, floor / 640)
  }

  draw(frame: Frame): void {
    const { ctx, time, dt, voices, width, floor, palette, calm, detail } = frame
    const unit = floor / 640
    for (const voice of voices) {
      if (voice.released === null && Math.random() < dt * 9 * voice.level * (0.4 + 0.6 * detail)) this.emit(voice, frame, 1, 0.55)
    }

    const [w, h] = [Math.ceil(width / SHRINK), Math.ceil(floor / SHRINK)]
    if (this.layer.width !== w || this.layer.height !== h) {
      this.layer.width = w
      this.layer.height = h
    }
    const { soft } = this
    soft.setTransform(1, 0, 0, 1, 0, 0)
    soft.globalCompositeOperation = 'source-over'
    soft.clearRect(0, 0, w, h)
    // Deckend statt leuchtend gemischt: So verlaufen die Farben ineinander, ohne weiß auszubrennen.
    const settle = 1 - Math.exp(-dt * 1.5)
    const flow = calm ? 0.35 : 1
    for (const p of this.puffs) {
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) continue
      // Zwei Wirbelgrößen ohne Quellen und Senken, so bleiben die Schwaden zusammen.
      const [a, b] = [(p.x / unit) * 0.0085, (p.y / unit) * 0.0085 + time * 0.16]
      const [c, d] = [(p.x / unit) * 0.021 - time * 0.2, (p.y / unit) * 0.021]
      const targetX = (Math.sin(a) * Math.cos(b) * 85 + Math.sin(c) * Math.cos(d) * 45) * unit * flow
      const targetY = (-Math.cos(a) * Math.sin(b) * 60 - Math.cos(c) * Math.sin(d) * 38 - 44) * unit
      p.vx += (targetX - p.vx) * settle
      p.vy += (targetY - p.vy) * settle
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.turn += p.spin * dt * flow
      const size = (p.size + p.grow * Math.sqrt(p.age)) * unit
      soft.setTransform(1 / SHRINK, 0, 0, 1 / SHRINK, p.x / SHRINK, p.y / SHRINK)
      soft.rotate(p.turn)
      soft.globalAlpha = Math.min(1, p.age / 0.25) * (1 - t) ** 1.4 * p.strength * 0.75
      soft.drawImage(cloud(palette, p.note, p.shape), -size, -size, size * 2, size * 2)
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life)

    ctx.globalCompositeOperation = 'lighter'
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.layer, 0, 0, w * SHRINK, h * SHRINK)
    this.dust.draw(ctx, palette, time, dt, unit)
    ctx.globalCompositeOperation = 'source-over'
  }

  private emit(voice: Voice, { layout, floor, palette }: Scene, count: number, power: number): void {
    const { center, width } = keyFor(layout, voice.note)
    const unit = floor / 640
    for (let i = 0; i < count; i++) {
      if (this.puffs.length >= MAX_PUFFS) this.puffs.shift()
      const angle = (Math.random() - 0.5) * 0.9
      const speed = (70 + 330 * voice.velocity * Math.random()) * power * unit
      this.puffs.push({
        note: Math.random() < 0.1 ? ACCENT : palette.vary(voice.note, 0),
        x: center + (Math.random() - 0.5) * width,
        y: floor + 8 * unit,
        vx: Math.sin(angle) * speed,
        vy: -Math.cos(angle) * speed,
        size: 16 + 14 * Math.random(),
        grow: 34 + 34 * Math.random(),
        turn: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.9,
        age: 0,
        life: 3.5 + Math.random() * 3.5,
        strength: (0.4 + 0.5 * voice.velocity) * (0.7 + 0.3 * Math.random()),
        shape: Math.floor(Math.random() * SHAPES),
      })
    }
  }
}
