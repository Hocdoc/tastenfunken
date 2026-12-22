import { ACCENT, drawLight, radial, type Palette } from '../color'
import { createLayout, keyAt, keyFor, type Key, type KeyboardLayout } from '../keyboard-layout'
import type { KeySurface } from '../play-input'
import { Dust } from '../visuals/dust'
import { RISE } from './jump'
import { HIGHEST, LOWEST } from './levels'
import { SHARP_NAMES } from './notation'
import { fold, heightOf, zoneOf, type Coin, type Run } from './run'
import { drawRunner } from './runner'
import { Staff } from './staff'

const FELT = 4
const FONT = "'Bricolage Grotesque Variable', system-ui, sans-serif"
const ZONE_NAMES = ['tief', 'mittel', 'hoch']
/** Je ein Ton aus der Mitte der drei Bereiche, für Farbe und Lage */
const ZONE_NOTES = [62, 68, 74]

const TRAIL_POINTS = 46
/** Bei diesen Serien gibt es einen Glückwunsch. */
const MILESTONES = new Set([5, 10, 20, 30, 40, 50])

export interface GameFrame {
  run: Run
  /** Gerade gedrückte Tasten, in den Spielumfang geholt */
  pressed: ReadonlySet<number>
  /** Lautstärke je Tonklasse, 0 bis 1. Damit leuchten die Orgelpfeifen. */
  sounding: readonly number[]
  /** Nächste Taste zeigen */
  help: boolean
  time: number
  dt: number
}

interface Popup {
  text: string
  note: number
  size: number
  age: number
}

interface Geometry {
  width: number
  height: number
  /** Oberste Notenlinie und Abstand der Linien */
  staffY: number
  staffGap: number
  floor: number
  /** Höhe der Saite, auf der die Figur läuft */
  ground: number
  /** Pixel je Halbton */
  step: number
  radius: number
  runnerX: number
  /** Pixel je Sekunde im Lied */
  speed: number
  keyboardX: number
  layout: KeyboardLayout
}

/** Zeichnet Welt, Münzen, Figur und die Klaviatur des Spiels. */
export class GameView implements KeySurface {
  private readonly ctx: CanvasRenderingContext2D
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private geometry: Geometry
  private dust = new Dust()
  private bursts = new WeakSet<Coin>()
  private squash = 0
  private shock = 0
  private wobble = 0
  private lastY = 0
  private trail: { x: number; y: number; note: number }[] = []
  private popup: Popup | null = null
  /** 1 zeichnet alles, darunter fallen auf langsamen Geräten Polarlicht, hintere Pfeifen und Leuchtspur weg. */
  private detail = 1
  private frameTime = 1 / 60
  private showStaff = true
  private readonly staff = new Staff()
  private readonly shine = radial(48, [
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.4, 'rgba(255, 255, 255, 0.35)'],
    [1, 'rgba(255, 255, 255, 0)'],
  ])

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
    const { layout, keyboardX, floor } = this.geometry
    return keyAt(layout, clientX - keyboardX, clientY - floor - FELT)
  }

  /** Notenzeile über der Bahn zeigen? */
  set notation(visible: boolean) {
    this.showStaff = visible
    this.geometry = this.measure()
  }

  landed(): void {
    this.squash = 1
    this.wobble = 1
    if (this.reducedMotion.matches) return
    const { runnerX, ground, radius, height } = this.geometry
    this.dust.emitMotes(this.palette, 66, runnerX, ground, radius * 2, 10, 0.12, Math.min(1, height / 720))
  }

  stumbled(): void {
    this.shock = 1
  }

  caught(coin: Coin, precise: boolean, series: number): void {
    if (coin.small) return
    if (MILESTONES.has(series)) this.popup = { text: `${series} in Serie!`, note: ACCENT, size: 1.7, age: 0 }
    else if (precise) this.popup = { text: 'Genau!', note: coin.note, size: 1, age: 0 }
  }

  draw({ run, pressed, sounding, help, time, dt }: GameFrame): void {
    const { ctx, palette } = this
    const { width, height, floor, ground, step, radius, runnerX, speed, staffY, staffGap } = this.geometry
    const calm = this.reducedMotion.matches
    // Im Menü gibt es keine Münzen, die näher kommen.
    const playing = run.level.bass.length > 0
    this.adapt(dt)
    const rich = this.detail > 0.5
    this.squash *= Math.exp(-dt * 12)
    this.wobble *= Math.exp(-dt * 3.5)
    this.shock *= Math.exp(-dt * 2.5)

    this.drawSky(run, sounding, time, calm, rich)
    if (playing && !run.level.exact) this.drawZones()

    const y = ground - radius - run.jump.height * step
    const climb = dt > 0 ? (this.lastY - y) / dt : 0
    this.lastY = y
    const note = run.jump.note === null ? 66 : fold(run.jump.note)

    if (playing) this.drawThread(run)
    if (!calm && rich) this.drawTrail(y, note, speed * run.rate * dt, run.glow)
    for (const coin of run.coins) this.drawCoin(coin, run, y, time, calm)
    this.drawGround(run, time, calm)

    ctx.globalCompositeOperation = 'lighter'
    this.dust.draw(ctx, palette, time, dt, Math.min(1, height / 720), -speed * run.rate * 0.35)
    ctx.globalCompositeOperation = 'source-over'

    drawRunner(
      ctx,
      palette,
      { x: runnerX, y, radius: radius * 1.15, climb, onGround: run.jump.onGround, squash: calm ? 0 : this.squash, shock: this.shock, note, glow: run.glow },
      time,
    )
    this.drawPopup(y, dt, calm)

    if (playing && this.showStaff) {
      this.staff.draw(ctx, palette, run, { width, y: staffY, gap: staffGap, playheadX: runnerX, speed })
    }
    this.drawKeyboard(run, pressed, help, time)
    if (playing && run.time < 0) this.drawCountdown(-run.time, width, floor, calm)
  }

  private adapt(dt: number): void {
    this.frameTime += (dt - this.frameTime) * 0.05
    const change = this.frameTime > 1 / 42 ? -0.01 : this.frameTime < 1 / 55 ? 0.001 : 0
    this.detail = Math.min(1, Math.max(0, this.detail + change))
  }

  private measure(): Geometry {
    const { clientWidth: width, clientHeight: height } = this.canvas
    const ratio = Math.min(2, devicePixelRatio)
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

    // Dieselben Werte stehen als --keyboard in game.css.
    const keyboardHeight = Math.max(84, Math.min(width * 0.115, height * 0.24))
    const keyboardWidth = Math.min(width, 860)
    const floor = height - keyboardHeight - FELT
    const staffGap = Math.max(5, Math.min(10, height * 0.0135))
    const header = this.header.offsetHeight
    const staffY = header + staffGap * 2.4
    const top = this.showStaff ? staffY + staffGap * 7 : header
    const ground = floor - Math.max(14, (floor - top) * 0.09)
    const step = (ground - top) / (heightOf(HIGHEST) + 5)
    return {
      width,
      height,
      staffY,
      staffGap,
      floor,
      ground,
      step,
      radius: Math.max(11, Math.min(24, step * 1.25)),
      runnerX: Math.max(64, width * 0.2),
      speed: Math.max(150, Math.min(290, width * 0.21)),
      keyboardX: (width - keyboardWidth) / 2,
      layout: createLayout(keyboardWidth, keyboardHeight, LOWEST, HIGHEST),
    }
  }

  private yOf(note: number): number {
    const { ground, radius, step } = this.geometry
    return ground - radius - heightOf(note) * step
  }

  /** Nachthimmel mit Sternen, Polarlicht und einer Orgel am Horizont. Mit der Serie beginnt alles zu leuchten. */
  private drawSky(run: Run, sounding: readonly number[], time: number, calm: boolean, rich: boolean): void {
    const { ctx, palette } = this
    const { width, height, ground, speed } = this.geometry
    const travelled = calm ? 0 : (run.time + 100) * speed
    ctx.fillStyle = '#050409'
    ctx.fillRect(0, 0, width, height)

    for (let i = 0; i < 90; i++) {
      const x = (((random(i) * 1.1 * width - travelled * 0.02) % (width + 8)) + width + 8) % (width + 8)
      const twinkle = calm ? 0.6 : 0.6 + 0.4 * Math.sin(time * (1 + random(i + 300) * 2) + i)
      const size = 0.7 + random(i + 200) * 1.3
      ctx.fillStyle = palette.color(40 + ((i * 11) % 56), (0.25 + run.glow * 0.65) * twinkle)
      ctx.fillRect(x - size, random(i + 100) * ground * 0.75, size * 2, size * 2)
    }

    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; rich && i < 6; i++) {
      const drift = calm ? 0 : Math.sin(time * 0.17 + i * 1.9) * width * 0.07
      const x = ((i + 0.5) / 6) * width + drift
      const y = ground * (0.42 + 0.14 * Math.sin(i * 2.3 + (calm ? 0 : time * 0.21)))
      drawLight(ctx, palette.glow(42 + i * 10), x, y, width * 0.24, 0.1 + run.glow * 0.42, ground * 0.62)
    }
    ctx.globalCompositeOperation = 'source-over'

    for (const [depth, parallax] of [
      [0.5, 0.08],
      [1, 0.2],
    ] as const) {
      if (depth < 1 && !rich) continue
      const pitch = 34 + 26 * depth
      const offset = travelled * parallax
      const first = Math.floor(offset / pitch)
      for (let i = first; (i - first - 1) * pitch < width; i++) {
        this.drawPipe(i * pitch - offset + 3, pitch - 6, depth, i, sounding, run.glow)
      }
      // Jede Reihe versinkt zum Boden hin im Dunst, damit Münzen und Figur klar davor stehen.
      const haze = ctx.createLinearGradient(0, ground * 0.5, 0, ground)
      haze.addColorStop(0, 'rgba(5, 4, 9, 0)')
      haze.addColorStop(1, `rgba(5, 4, 9, ${0.45 + 0.35 * depth})`)
      ctx.fillStyle = haze
      ctx.fillRect(0, ground * 0.5, width, ground * 0.5 + 1)
    }
  }

  /** Eine Orgelpfeife. Sie strahlt nach oben, solange ihr Ton klingt. */
  private drawPipe(x: number, w: number, depth: number, index: number, sounding: readonly number[], glow: number): void {
    const { ctx, palette } = this
    const { ground } = this.geometry
    const pitchClass = (((index * 7) % 12) + 12) % 12
    const energy = sounding[pitchClass]! * (0.4 + 0.6 * depth)
    const note = 42 + ((((index * 5 + depth * 20) % 50) + 50) % 50)
    const tall = 0.16 + 0.26 * random(index + depth * 1000) + 0.12 * Math.sin(index * 0.55)
    const h = ground * tall * (1.25 - depth * 0.35) * (1 + energy * 0.06)
    const y = ground - h

    if (energy > 0.02) {
      ctx.globalCompositeOperation = 'lighter'
      drawLight(ctx, palette.glow(note), x + w / 2, y, w * 1.5, energy * 0.9, h * 0.9)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.fillStyle = '#0a0812'
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, [w / 2, w / 2, 0, 0])
    ctx.fill()
    ctx.fillStyle = palette.color(note, 0.1 + 0.08 * depth + glow * 0.22 * depth + energy * 0.6)
    ctx.fill()
    // Glanzkante und Mund der Pfeife
    ctx.fillStyle = `rgba(255, 250, 235, ${0.05 + glow * 0.08 + energy * 0.35})`
    ctx.fillRect(x + w * 0.2, y + w * 0.45, w * 0.1, h)
    ctx.fillStyle = 'rgba(5, 4, 9, 0.6)'
    ctx.fillRect(x + w * 0.28, y + h * 0.42, w * 0.44, w * 0.2)
  }

  /** Im freien Lauf: drei Bahnen für tief, mittel und hoch */
  private drawZones(): void {
    const { ctx, palette } = this
    const { width, step } = this.geometry
    const edges = [59.5, 65.5, 71, 77].map((note) => this.yOf(note))
    ZONE_NAMES.forEach((name, i) => {
      const note = ZONE_NOTES[i]!
      ctx.fillStyle = palette.color(note, 0.07)
      ctx.fillRect(0, edges[i + 1]! + 2, width, edges[i]! - edges[i + 1]! - 4)
      ctx.font = `600 ${Math.max(12, Math.min(17, step))}px ${FONT}`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = palette.color(note, 0.85)
      ctx.fillText(name, 12, (edges[i]! + edges[i + 1]!) / 2)
    })
  }

  /** Feine Linie von Münze zu Münze. Sie zeigt den Verlauf der Melodie. */
  private drawThread(run: Run): void {
    const { ctx, palette } = this
    const { width, runnerX, speed } = this.geometry
    ctx.lineWidth = 2
    let before: { x: number; y: number } | null = null
    for (const coin of run.mains) {
      const x = runnerX + (coin.time - run.time) * speed
      if (coin.state !== 'waiting' || x < -60) continue
      const y = this.yOf(coin.note)
      if (before) {
        const middle = (before.x + x) / 2
        ctx.strokeStyle = palette.color(coin.note, 0.35)
        ctx.beginPath()
        ctx.moveTo(before.x, before.y)
        ctx.bezierCurveTo(middle, before.y, middle, y, x, y)
        ctx.stroke()
      }
      if (x > width + 60) break
      before = { x, y }
    }
  }

  /** Leuchtspur, die der Figur nachweht */
  private drawTrail(y: number, note: number, shift: number, glow: number): void {
    const { ctx, palette } = this
    const { runnerX, radius } = this.geometry
    for (const point of this.trail) point.x -= shift * 0.8 + 0.6
    this.trail.push({ x: runnerX - radius * 0.3, y, note })
    if (this.trail.length > TRAIL_POINTS) this.trail.shift()

    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'butt'
    for (let i = 1; i < this.trail.length; i++) {
      const t = i / this.trail.length
      const from = this.trail[i - 1]!
      const to = this.trail[i]!
      ctx.strokeStyle = palette.color(to.note - (1 - t) * 24, t * t * (0.16 + glow * 0.34))
      ctx.lineWidth = radius * (0.2 + 1.1 * t)
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawPopup(runnerY: number, dt: number, calm: boolean): void {
    const { ctx, palette } = this
    const { runnerX, radius } = this.geometry
    if (!this.popup || (this.popup.age += dt) > 0.9) return
    const { text, note, size, age } = this.popup
    const t = age / 0.9
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.globalAlpha = Math.min(1, (1 - t) * 2.5)
    ctx.font = `800 ${Math.max(15, radius) * size * (calm ? 1 : 1 + 0.25 * Math.exp(-age * 14))}px ${FONT}`
    ctx.fillStyle = palette.color(note)
    ctx.fillText(text, runnerX + radius * 1.6, runnerY - radius * (1.8 + (calm ? 0 : t * 1.6)))
    ctx.globalAlpha = 1
  }

  private drawCoin(coin: Coin, run: Run, runnerY: number, time: number, calm: boolean): void {
    const { ctx, palette } = this
    const { width, height, runnerX, speed, radius } = this.geometry
    const x = runnerX + (coin.time - run.time) * speed
    if (x > width + 60 || x < -60) return
    const y = this.yOf(coin.note)
    const age = run.elapsed - coin.settledAt
    const size = radius * (coin.small ? 0.4 : 1)

    if (coin.state === 'caught') {
      // Die Münze fliegt der Figur entgegen und zerplatzt, wenn beide oben sind.
      const flight = coin.small ? 1 : Math.min(1, age / RISE)
      if (flight < 1) {
        this.drawDisc(x + (runnerX - x) * flight, y, size, coin, run, 1)
        return
      }
      if (!this.bursts.has(coin)) {
        this.bursts.add(coin)
        if (!calm) {
          const power = coin.small ? 0.2 : 0.35 + run.glow * 0.45
          const unit = Math.min(1, height / 720)
          this.dust.emitMotes(palette, coin.note, runnerX, runnerY, radius * 2, coin.small ? 8 : 40 + run.glow * 70, power, unit)
          if (!coin.small && run.glow > 0.3) this.dust.emitWisps(palette, coin.note, runnerX, runnerY, 1 + Math.round(run.glow * 3), power * 0.7, unit)
        }
      }
      const ring = (age - (coin.small ? 0 : RISE)) / 0.35
      if (ring < 1 && !coin.small) {
        ctx.strokeStyle = palette.color(coin.note, (1 - ring) * 0.9)
        ctx.lineWidth = 3 * (1 - ring) + 0.5
        ctx.beginPath()
        ctx.arc(runnerX, y, size * (1.1 + ring * 1.8), 0, Math.PI * 2)
        ctx.stroke()
      }
      return
    }

    const bob = calm ? 0 : Math.sin(time * 3 + coin.time * 4) * radius * 0.08
    this.drawDisc(x, y + bob, size, coin, run, coin.state === 'missed' ? 0.22 : 1)
  }

  private drawDisc(x: number, y: number, size: number, coin: Coin, run: Run, alpha: number): void {
    const { ctx, palette } = this
    if (alpha === 1) {
      ctx.globalCompositeOperation = 'lighter'
      drawLight(ctx, palette.glow(coin.note), x, y, size * 2.6, 0.5)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.globalAlpha = alpha
    // Kräftiger Rand, helle Fläche und ein Lichtpunkt oben links
    ctx.fillStyle = palette.color(coin.note - 12)
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = palette.color(coin.note)
    ctx.beginPath()
    ctx.arc(x, y, size * 0.82, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(this.shine, x - size * 0.8, y - size * 0.85, size * 1.1, size * 1.1)
    ctx.globalAlpha = alpha
    if (!coin.small) {
      if (coin === run.next && alpha === 1) {
        const pulse = 0.5 + 0.5 * Math.sin(run.elapsed * 7)
        ctx.strokeStyle = `rgba(255, 252, 240, ${0.45 + 0.45 * pulse})`
        ctx.lineWidth = Math.max(1.5, size * 0.1)
        ctx.beginPath()
        ctx.arc(x, y, size * (1.2 + 0.1 * pulse), 0, Math.PI * 2)
        ctx.stroke()
      }
      if (run.level.exact) {
        const name = SHARP_NAMES[coin.note % 12]!
        ctx.fillStyle = '#140b12'
        ctx.font = `700 ${size * (name.length > 1 ? 0.8 : 1.15)}px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(name, x, y + size * 0.06)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Der Boden ist eine gespannte Saite, die bei jeder Landung schwingt und sich darunter spiegelt. */
  private drawGround(run: Run, time: number, calm: boolean): void {
    const { ctx, palette } = this
    const { width, height, floor, ground, runnerX, radius } = this.geometry
    ctx.fillStyle = '#050409'
    ctx.fillRect(0, ground, width, height - ground)
    const light = ctx.createLinearGradient(0, 0, width, 0)
    for (let i = 0; i <= 6; i++) light.addColorStop(i / 6, palette.color(40 + i * 9))
    ctx.fillStyle = light
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = (0.05 + run.glow * 0.12) * (1 - i / 6)
      ctx.fillRect(0, ground + ((floor - ground) * i) / 6, width, (floor - ground) / 6)
    }
    ctx.globalAlpha = 1
    const amplitude = calm ? 0 : this.wobble * radius * 0.35
    ctx.strokeStyle = light
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let x = 0; x <= width + 8; x += 8) {
      const d = Math.abs(x - runnerX)
      ctx.lineTo(x, ground + amplitude * Math.sin(d * 0.035 - time * 26) * Math.exp(-d / 260))
    }
    ctx.globalAlpha = 0.12 + run.glow * 0.25
    ctx.lineWidth = 12
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = 2.5
    ctx.stroke()
  }

  private drawKeyboard(run: Run, pressed: ReadonlySet<number>, help: boolean, time: number): void {
    const { ctx, palette } = this
    const { floor, layout, keyboardX, width, height } = this.geometry
    const { exact } = run.level
    ctx.fillStyle = '#030206'
    ctx.fillRect(0, floor, width, height - floor)

    const next = run.next
    // Die Hilfe wird heller, je näher die Münze kommt.
    const near = next ? Math.max(0, 1 - (next.time - run.time) / 2) : 0
    const hinted = (key: Key) => help && near > 0 && (exact ? key.note === next!.note : zoneOf(key.note) === zoneOf(next!.note))

    const y = floor + FELT
    ctx.save()
    ctx.translate(keyboardX, 0)
    for (const black of [false, true]) {
      for (const key of layout.keys) {
        if (key.black !== black) continue
        const keyHeight = black ? layout.blackHeight : layout.height
        const color = exact ? key.note : ZONE_NOTES[zoneOf(key.note)]!
        const shape = () => {
          ctx.beginPath()
          ctx.roundRect(key.x + (black ? 0 : 1), y, key.width - (black ? 0 : 2), keyHeight, [0, 0, black ? 3 : 5, black ? 3 : 5])
          ctx.fill()
        }
        ctx.fillStyle = black ? '#121015' : '#b4ada8'
        shape()
        if (hinted(key)) {
          const pulse = 0.75 + 0.25 * Math.sin(time * 7)
          ctx.fillStyle = palette.color(color, near * (exact ? 0.95 : 0.6) * pulse)
          shape()
        }
        if (pressed.has(key.note)) {
          const light = ctx.createLinearGradient(0, y, 0, y + keyHeight)
          light.addColorStop(0, '#fffbe9')
          light.addColorStop(1, palette.color(color))
          ctx.fillStyle = light
          shape()
        }
        if (!black && key.width > 20) {
          ctx.fillStyle = '#2a2328'
          ctx.font = `600 ${Math.min(17, key.width * 0.34)}px ${FONT}`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'alphabetic'
          ctx.fillText(SHARP_NAMES[key.note % 12]!, key.center, y + keyHeight - 9)
        }
      }
    }
    for (const note of pressed) {
      ctx.globalCompositeOperation = 'lighter'
      drawLight(ctx, palette.glow(note), keyFor(layout, note).center, floor, layout.height * 0.6, 0.6)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.restore()
    ctx.fillStyle = '#6d1426'
    ctx.fillRect(keyboardX, floor, layout.width, FELT)
  }

  private drawCountdown(left: number, width: number, floor: number, calm: boolean): void {
    const { ctx, palette } = this
    const seconds = Math.ceil(left)
    const fresh = left - Math.floor(left) || 1
    ctx.fillStyle = palette.color(ACCENT, calm ? 1 : Math.min(1, fresh * 1.6))
    ctx.font = `800 ${Math.min(160, floor * 0.3) * (calm ? 1 : 0.8 + 0.3 * fresh)}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(seconds), width / 2, floor * 0.55)
  }
}

/** Immer dieselbe Zufallszahl zwischen 0 und 1 für dieselbe Stelle */
function random(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453
  return x - Math.floor(x)
}
