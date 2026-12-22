import { drawLight, type Palette } from '../color'
import { drawFinger } from '../game/fingers'
import { fitCanvas, FONT, GameKeyboard } from '../game/keyboard'
import { SHARP_NAMES } from '../game/notation'
import { drawAurora, drawStars, Pace, random } from '../game/sky'
import { drawChordStaff } from '../game/staff'
import type { Key } from '../keyboard-layout'
import type { KeySurface } from '../play-input'
import { Dust } from '../visuals/dust'
import { CHORD_FINGERS } from './chords'
import type { Garden, Seed } from './garden'
import { drawBud, drawPlant, plantColor } from './plants'

/** Dauer, bis eine Pflanze ausgewachsen ist, und Flug des Samens zum Boden */
const GROWING = 1.5
const DROP = 0.22

export interface GardenFrame {
  garden: Garden
  pressed: ReadonlySet<number>
  help: boolean
  /** Fingersatz zeigen */
  fingers: boolean
  notation: boolean
  /** Läuft ein Spiel? Sonst ist nur der Garten zu sehen. */
  playing: boolean
  time: number
  dt: number
}

interface Geometry {
  width: number
  height: number
  top: number
  ground: number
  keyboard: GameKeyboard
}

/** Zeichnet den nächtlichen Garten, die schwebenden Samen und die Klaviatur. */
export class GardenView implements KeySurface {
  private readonly ctx: CanvasRenderingContext2D
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly pace = new Pace()
  private readonly dust = new Dust()
  private geometry: Geometry
  private dawn = 0
  private shake = 0
  private shine = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly header: HTMLElement,
    private readonly palette: Palette,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.geometry = this.measure()
    const observer = new ResizeObserver(() => (this.geometry = this.measure()))
    observer.observe(canvas)
    observer.observe(header)
  }

  keyAt(clientX: number, clientY: number): Key | null {
    return this.geometry.keyboard.keyAt(clientX, clientY)
  }

  wrong(): void {
    this.shake = 1
  }

  bloomed(garden: Garden, seed: Seed): void {
    this.shine = 1
    if (this.reducedMotion.matches) return
    const { x, y, size } = this.place(garden, garden.seeds.indexOf(seed))
    const unit = Math.min(1, this.geometry.height / 720)
    const color = plantColor(seed.chord)
    this.dust.emitMotes(this.palette, color, x, y, size * 0.3, 60 + 90 * seed.power, 0.35 + 0.4 * seed.power, unit)
    this.dust.emitWisps(this.palette, color, x, y, 2 + Math.round(4 * seed.power), 0.5, unit)
  }

  draw({ garden, pressed, help, fingers, notation, playing, time, dt }: GardenFrame): void {
    const { ctx, palette } = this
    const { width, height, keyboard } = this.geometry
    const calm = this.reducedMotion.matches
    const rich = this.pace.measure(dt)
    // Mit jeder Blüte rückt der Morgen näher.
    const progress = garden.bloomed / garden.seeds.length
    this.dawn += (progress - this.dawn) * (1 - Math.exp(-dt * 1.2))
    this.shake *= Math.exp(-dt * 6)
    this.shine *= Math.exp(-dt * 1.4)

    this.drawLandscape(time, calm, rich)
    this.drawPlants(garden, time, calm)
    if (playing) this.drawSeed(garden, time, calm)

    ctx.globalCompositeOperation = 'lighter'
    this.dust.draw(ctx, palette, time, dt, Math.min(1, height / 720))
    if (!calm) this.drawFireflies(garden.bloomed, time)
    ctx.globalCompositeOperation = 'source-over'

    ctx.fillStyle = '#050409'
    ctx.fillRect(0, keyboard.floor, width, height)
    const { active } = garden
    if (playing && active) this.drawTask(garden, active, notation, fingers, calm)

    const wanted = new Set(help && playing ? active?.tones : [])
    const color = active ? plantColor(active.chord) : 0
    const fingering =
      fingers && playing && active
        ? { keys: new Map(active.tones.map((tone, i) => [tone, CHORD_FINGERS[i]!])), onKeys: help }
        : undefined
    keyboard.draw(ctx, palette, pressed, (note) => (wanted.has(note) ? 0.9 : 0), time, active ? () => color : undefined, fingering)
  }

  private measure(): Geometry {
    const { width, height } = fitCanvas(this.canvas, this.ctx)
    const keyboard = new GameKeyboard(width, height)
    const top = this.header.offsetHeight
    return { width, height, top, ground: keyboard.floor - (keyboard.floor - top) * 0.13, keyboard }
  }

  /** Platz einer Pflanze: gleichmäßig verteilt, in drei Reihen hintereinander */
  private place(garden: Garden, index: number): { x: number; y: number; size: number; row: number } {
    const { width, ground, top, keyboard } = this.geometry
    const count = garden.seeds.length
    const slot = (index * stride(count)) % count
    const row = index % 3
    const x = width * (0.06 + 0.84 * ((slot + 0.5) / count))
    const depth = keyboard.floor - ground
    return { x, y: ground + depth * (0.12 + 0.36 * row) + this.hill(x), size: (ground - top) * (0.42 + 0.07 * row), row }
  }

  private hill(x: number): number {
    return Math.sin((x / this.geometry.width) * 5 + 0.6) * this.geometry.height * 0.012
  }

  /** Nacht, die mit jeder Blüte heller wird: Sterne, Polarlicht, Morgenrot und Hügel */
  private drawLandscape(time: number, calm: boolean, rich: boolean): void {
    const { ctx, palette, dawn } = this
    const { width, height, ground, top } = this.geometry
    ctx.fillStyle = '#050409'
    ctx.fillRect(0, 0, width, height)
    const sky = { width, ground, glow: this.shine * 0.5 + dawn * 0.3, time, calm }
    drawStars(ctx, palette, sky, calm ? 0 : time * 2)
    if (rich) drawAurora(ctx, palette, sky)

    const morning = ctx.createLinearGradient(0, top, 0, ground)
    morning.addColorStop(0, palette.color(38, 0.05 + dawn * 0.2))
    morning.addColorStop(0.6, palette.color(54, 0.04 + dawn * 0.36))
    morning.addColorStop(1, palette.color(78, 0.06 + dawn * 0.6))
    ctx.fillStyle = morning
    ctx.fillRect(0, 0, width, ground + height * 0.05)

    ctx.globalCompositeOperation = 'lighter'
    drawLight(ctx, palette.glow(84), width * 0.5, ground - height * 0.02, width * 0.4, 0.06 + dawn * 0.7, height * 0.3)
    ctx.globalCompositeOperation = 'source-over'

    for (const [rise, waves, tint] of [
      [0.13, 3.1, 0.2],
      [0.07, 4.6, 0.12],
    ] as const) {
      ctx.fillStyle = '#0b0812'
      this.hillPath(rise, waves)
      ctx.fill()
      ctx.fillStyle = palette.color(44, tint * (0.5 + dawn))
      ctx.fill()
    }

    const meadow = ctx.createLinearGradient(0, ground, 0, this.geometry.keyboard.floor)
    meadow.addColorStop(0, '#17101f')
    meadow.addColorStop(1, '#08060c')
    ctx.fillStyle = meadow
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width + 16; x += 16) ctx.lineTo(x, ground + this.hill(x))
    ctx.lineTo(width, height)
    ctx.fill()

    // Gras am Rand der Wiese
    ctx.strokeStyle = palette.color(50, 0.28 + dawn * 0.4)
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let i = 0; i < width / 9; i++) {
      const x = i * 9 + random(i) * 9
      const h = height * (0.012 + 0.022 * random(i + 500))
      const lean = (calm ? 0 : Math.sin(time * 1.1 + x * 0.012) * h * 0.25) + (random(i + 900) - 0.5) * h
      const y = ground + this.hill(x) + 1
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x, y - h * 0.6, x + lean, y - h)
    }
    ctx.stroke()
  }

  private hillPath(rise: number, waves: number): void {
    const { ctx } = this
    const { width, height, ground } = this.geometry
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width + 20; x += 20) {
      const t = x / width
      ctx.lineTo(x, ground - height * rise * (0.55 + 0.45 * Math.sin(t * waves + rise * 40)))
    }
    ctx.lineTo(width + 20, height)
    ctx.closePath()
  }

  private drawPlants(garden: Garden, time: number, calm: boolean): void {
    const { ctx, palette } = this
    garden.seeds
      .map((seed, index) => ({ seed, ...this.place(garden, index) }))
      .sort((a, b) => a.row - b.row)
      .forEach(({ seed, x, y, size }) => {
        const age = garden.elapsed - seed.settledAt - DROP
        if (age < 0 || seed.state === 'waiting' || seed.state === 'falling') return
        const growth = Math.min(1, age / GROWING)
        if (seed.state === 'asleep') return drawBud(ctx, x, y, size, growth)
        drawPlant(ctx, palette, {
          chord: seed.chord,
          x,
          y,
          height: size * (0.65 + 0.55 * seed.power),
          growth: calm ? 1 : growth,
          sway: calm ? 0 : Math.sin(time * 1.3 + x * 0.01) * 0.035 + this.shine * Math.sin(time * 9 + x) * 0.02,
          shine: this.shine,
        })
      })
  }

  /** Der fallende Samen mit seinem Schirm, dazu die eben gespielten auf dem Weg in die Erde */
  private drawSeed(garden: Garden, time: number, calm: boolean): void {
    const { ctx, palette } = this
    const { top, width } = this.geometry
    garden.seeds.forEach((seed, index) => {
      const dropping = seed.state === 'bloomed' && garden.elapsed - seed.settledAt < DROP
      if (seed.state !== 'falling' && !dropping) return
      const { x: targetX, y: groundY, size } = this.place(garden, index)
      const r = Math.max(13, Math.min(22, size * 0.075))
      const from = top + this.taskHeight() + r * 3
      const drift = calm ? 0 : Math.sin(time * 0.9 + index) * r * 1.4 * (1 - seed.fallen)
      let y = from + (groundY - r - from) * seed.fallen
      if (dropping) y += (groundY - y) * ((garden.elapsed - seed.settledAt) / DROP) ** 2
      const shake = calm ? 0 : Math.sin(time * 55) * this.shake * r * 0.4
      const x = Math.max(r * 2.5, Math.min(width - r * 2.5, targetX + drift + shake))
      const color = plantColor(seed.chord)

      ctx.globalCompositeOperation = 'lighter'
      drawLight(ctx, palette.glow(color), x, y, r * 5, 0.8)
      ctx.globalCompositeOperation = 'source-over'
      // Schirm wie bei einer Pusteblume
      ctx.strokeStyle = palette.color(color, 0.75)
      ctx.lineWidth = 1.3
      ctx.beginPath()
      for (let i = -4; i <= 4; i++) {
        const angle = i * 0.27 + (calm ? 0 : Math.sin(time * 1.7) * 0.08)
        ctx.moveTo(x, y - r)
        ctx.lineTo(x + Math.sin(angle) * r * 2.3, y - r - Math.cos(angle) * r * 1.9)
      }
      ctx.stroke()
      ctx.fillStyle = palette.color(color)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#140b12'
      ctx.font = `800 ${r * 1.25}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(this.shortName(seed), x, y + r * 0.08)
    })
  }

  private shortName({ chord, tones }: Seed): string {
    return tones.length === 1 ? SHARP_NAMES[tones[0]! % 12]! : chord.short
  }

  private taskHeight(): number {
    return Math.max(56, Math.min(110, this.geometry.height * 0.15))
  }

  /** Oben in der Mitte: was zu spielen ist, als Name, Töne und Noten */
  private drawTask(garden: Garden, seed: Seed, notation: boolean, fingers: boolean, calm: boolean): void {
    const { ctx, palette } = this
    const { width, top } = this.geometry
    const height = this.taskHeight()
    const found = garden.found
    const color = plantColor(seed.chord)
    const single = seed.tones.length === 1
    const name = single ? `Spiel ein ${this.shortName(seed)}` : seed.chord.name
    const tones = single ? [] : seed.tones.map((tone, i) => ({ tone, label: SHARP_NAMES[tone % 12]!, finger: CHORD_FINGERS[i]! }))
    const badge = height * 0.11
    const badgeSpace = fingers ? badge * 2.3 : 0
    const next = garden.upcoming
    const after = next ? `dann ${single ? this.shortName(next) : next.chord.name}` : ''

    const nameFont = `800 ${height * 0.42}px ${FONT}`
    const toneFont = `700 ${height * 0.23}px ${FONT}`
    const afterFont = `500 ${Math.max(13, height * 0.16)}px ${FONT}`
    const measure = (font: string, text: string) => {
      ctx.font = font
      return ctx.measureText(text).width
    }
    const space = height * 0.17
    const tonesWidth = tones.reduce((sum, { label }) => sum + measure(toneFont, label) + badgeSpace + space, 0)
    const textWidth = Math.max(measure(nameFont, name), tonesWidth + measure(afterFont, after))
    const gap = height * 0.095
    const staffWidth = notation ? gap * 9 : 0
    const block = staffWidth + (notation ? gap * 3 : 0) + textWidth

    ctx.save()
    // Auf schmalen Bildschirmen schrumpft die Zeile, bis sie passt.
    const scale = Math.min(1, (width - 32) / block)
    ctx.translate(width / 2 + (calm ? 0 : Math.sin(this.shake * 30) * this.shake * 6), top)
    ctx.scale(scale, scale)
    let x = -block / 2
    if (notation) {
      drawChordStaff(ctx, palette, seed.tones, found, { x, y: height * 0.27, width: staffWidth, gap })
      x += staffWidth + gap * 3
    }
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.font = nameFont
    ctx.fillStyle = palette.color(color)
    ctx.fillText(name, x, height * 0.34)
    // Die Töne leuchten auf, sobald sie erklingen.
    for (const { tone, label, finger } of tones) {
      ctx.font = toneFont
      ctx.textAlign = 'left'
      ctx.fillStyle = found.has(tone % 12) ? palette.color(color) : 'rgba(244, 236, 216, 0.85)'
      ctx.fillText(label, x, height * 0.76)
      x += ctx.measureText(label).width
      if (fingers) drawFinger(ctx, finger, x + badge * 1.3, height * 0.75, badge)
      x += badgeSpace + space
    }
    ctx.textAlign = 'left'
    ctx.font = afterFont
    ctx.fillStyle = '#bdb6ae'
    ctx.fillText(after, x, height * 0.765)
    ctx.restore()
  }

  private drawFireflies(count: number, time: number): void {
    const { ctx, palette } = this
    const { width, ground, height } = this.geometry
    for (let i = 0; i < count * 2; i++) {
      const x = width * (random(i + 40) + 0.05 * Math.sin(time * 0.31 + i * 1.7))
      const y = ground - height * (0.05 + 0.25 * random(i + 70) + 0.03 * Math.sin(time * 0.53 + i * 2.9))
      const pulse = Math.max(0, Math.sin(time * 1.4 + i * 2.3))
      drawLight(ctx, palette.ember(60 + ((i * 7) % 36)), x, y, 5, pulse)
    }
  }
}

/** Schrittweite, die alle Plätze genau einmal trifft und Nachbarn weit auseinander setzt */
export function stride(count: number): number {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
  let step = Math.max(1, Math.round(count * 0.382))
  while (gcd(step, count) !== 1) step++
  return step
}
