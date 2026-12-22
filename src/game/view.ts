import { NOTE_NAMES } from '../chord'
import { ACCENT, drawLight, type Palette } from '../color'
import { createLayout, keyAt, keyFor, type Key, type KeyboardLayout } from '../keyboard-layout'
import type { KeySurface } from '../play-input'
import { Dust } from '../visuals/dust'
import { RISE } from './jump'
import { HIGHEST, LOWEST } from './levels'
import { fold, heightOf, zoneOf, type Coin, type Run } from './run'
import { drawRunner } from './runner'

const FELT = 4
const FONT = "'Bricolage Grotesque Variable', system-ui, sans-serif"
const ZONE_NAMES = ['tief', 'mittel', 'hoch']
/** Je ein Ton aus der Mitte der drei Bereiche, für Farbe und Lage */
const ZONE_NOTES = [62, 68, 74]

interface Geometry {
  width: number
  height: number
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

  landed(): void {
    this.squash = 1
    this.wobble = 1
  }

  stumbled(): void {
    this.shock = 1
  }

  /** pressed: gerade gedrückte Tasten. help: nächste Taste zeigen */
  draw(run: Run, pressed: ReadonlySet<number>, help: boolean, time: number, dt: number): void {
    const { ctx, palette } = this
    const { width, height, floor, ground, step, radius, runnerX, speed } = this.geometry
    const calm = this.reducedMotion.matches
    this.squash *= Math.exp(-dt * 12)
    this.wobble *= Math.exp(-dt * 3.5)
    this.shock *= Math.exp(-dt * 2.5)

    this.drawSky(run, time, calm)
    if (!run.level.exact && run.next && run.next.time < 1e6) this.drawZones()

    const y = ground - radius - run.jump.height * step
    const climb = dt > 0 ? (this.lastY - y) / dt : 0
    this.lastY = y

    for (const coin of run.coins) this.drawCoin(coin, run, y, time, calm)
    this.drawString(run, time, calm)

    ctx.globalCompositeOperation = 'lighter'
    this.dust.draw(ctx, palette, time, dt, Math.min(1, height / 720), -speed * run.rate * 0.35)
    ctx.globalCompositeOperation = 'source-over'

    drawRunner(
      ctx,
      palette,
      {
        x: runnerX,
        y,
        radius,
        climb,
        onGround: run.jump.onGround,
        squash: calm ? 0 : this.squash,
        shock: this.shock,
        note: run.jump.note === null ? 66 : fold(run.jump.note),
        glow: run.glow,
      },
      time,
    )

    this.drawKeyboard(run, pressed, help, time)
    if (run.time < 0 && run.next && run.next.time < 1e6) this.drawCountdown(Math.ceil(-run.time), width, floor)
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
    const top = this.header.offsetHeight
    const ground = floor - Math.max(14, (floor - top) * 0.09)
    const step = (ground - top) / (heightOf(HIGHEST) + 5)
    return {
      width,
      height,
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

  /** Nachthimmel mit Orgelpfeifen am Horizont. Mit der Serie beginnen sie zu leuchten. */
  private drawSky(run: Run, time: number, calm: boolean): void {
    const { ctx, palette } = this
    const { width, height, ground, speed } = this.geometry
    ctx.fillStyle = '#050409'
    ctx.fillRect(0, 0, width, height)

    for (const [depth, drift] of [
      [0.5, 0.08],
      [1, 0.2],
    ] as const) {
      const pitch = 34 + 26 * depth
      const offset = calm ? 0 : (run.time + 100) * speed * drift
      const first = Math.floor(offset / pitch)
      for (let i = first; (i - first - 1) * pitch < width; i++) {
        const x = i * pitch - offset
        const tall = 0.18 + 0.3 * random(i + depth * 1000) + 0.14 * Math.sin(i * 0.55)
        const pipe = ground * tall * (1.25 - depth * 0.35)
        const note = 42 + ((i * 5 + depth * 20) % 50)
        const breath = calm ? 0.5 : 0.5 + 0.5 * Math.sin(time * 2.2 + i * 0.9)
        ctx.fillStyle = palette.color(note, 0.05 + 0.05 * depth + run.glow * (0.12 + 0.2 * breath) * depth)
        ctx.beginPath()
        ctx.roundRect(x + 3, ground - pipe, pitch - 6, pipe, [(pitch - 6) / 2, (pitch - 6) / 2, 0, 0])
        ctx.fill()
      }
    }
    // Zum Boden hin versinken sie im Dunkeln, damit Münzen und Figur klar davor stehen.
    const haze = ctx.createLinearGradient(0, ground * 0.45, 0, ground)
    haze.addColorStop(0, 'rgba(5, 4, 9, 0)')
    haze.addColorStop(1, 'rgba(5, 4, 9, 0.9)')
    ctx.fillStyle = haze
    ctx.fillRect(0, 0, width, ground + 1)
    ctx.fillStyle = '#050409'
    ctx.fillRect(0, ground, width, height - ground)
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
    ctx.fillStyle = palette.color(coin.note)
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fill()
    if (!coin.small) {
      ctx.strokeStyle = 'rgba(255, 252, 240, 0.75)'
      ctx.lineWidth = Math.max(1.5, size * 0.1)
      ctx.beginPath()
      ctx.arc(x, y, size * 0.8, 0, Math.PI * 2)
      ctx.stroke()
      if (run.level.exact) {
        const name = NOTE_NAMES[coin.note % 12]!
        ctx.fillStyle = '#140b12'
        ctx.font = `700 ${size * (name.length > 1 ? 0.85 : 1.1)}px ${FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(name, x, y + size * 0.06)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Der Boden ist eine gespannte Saite, die bei jeder Landung schwingt. */
  private drawString(run: Run, time: number, calm: boolean): void {
    const { ctx, palette } = this
    const { width, ground, runnerX, radius } = this.geometry
    const light = ctx.createLinearGradient(0, 0, width, 0)
    for (let i = 0; i <= 6; i++) light.addColorStop(i / 6, palette.color(40 + i * 9))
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
          ctx.fillText(NOTE_NAMES[key.note % 12]!, key.center, y + keyHeight - 9)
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

  private drawCountdown(seconds: number, width: number, floor: number): void {
    const { ctx, palette } = this
    ctx.fillStyle = palette.color(ACCENT)
    ctx.font = `800 ${Math.min(160, floor * 0.3)}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(seconds), width / 2, floor * 0.5)
  }
}

/** Immer dieselbe Zufallszahl zwischen 0 und 1 für dieselbe Stelle */
function random(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453
  return x - Math.floor(x)
}
