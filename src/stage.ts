import { drawLight, PALETTES, type Palette } from './color'
import { drawFlare, lightOf } from './flare'
import { createLayout, keyAt, keyFor, type Key } from './keyboard-layout'
import type { Scene, Visual } from './visuals/visual'
import type { Voice } from './voices'

const FELT = 4

/** Zeichenfläche: Hintergrund, aktuelle Visualisierung und Klaviatur. */
export class Stage {
  scene: Scene
  private readonly ctx: CanvasRenderingContext2D
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private frameTime = 1 / 60
  private background!: CanvasGradient
  private ivory!: CanvasGradient
  private ebony!: CanvasGradient

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly header: HTMLElement,
    signal: AbortSignal,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.scene = this.measure()
    const observer = new ResizeObserver(() => (this.scene = this.measure()))
    observer.observe(canvas)
    observer.observe(header)
    this.reducedMotion.addEventListener('change', () => (this.scene = this.measure()), { signal })
  }

  draw(visual: Visual, voices: readonly Voice[], time: number, dt: number): void {
    const { ctx, scene } = this
    this.adapt(dt)
    ctx.fillStyle = this.background
    ctx.fillRect(0, 0, scene.width, scene.floor + FELT + scene.layout.height)
    visual.draw({ ...scene, ctx, voices, time, dt })
    this.drawKeyboard(voices, scene.palette)
    this.drawFlares(voices, scene.palette, time)
  }

  keyAt(clientX: number, clientY: number): Key | null {
    const rect = this.canvas.getBoundingClientRect()
    const { layout, floor } = this.scene
    return keyAt(layout, clientX - rect.left, clientY - rect.top - floor - FELT)
  }

  /** Weniger Partikel, wenn das Gerät nicht mitkommt, und wieder mehr, sobald es Luft hat. */
  private adapt(dt: number): void {
    this.frameTime += (dt - this.frameTime) * 0.05
    const step = this.frameTime > 1 / 42 ? -0.02 : this.frameTime < 1 / 52 ? 0.005 : 0
    this.scene.detail = Math.min(1, Math.max(0.2, this.scene.detail + step))
  }

  private measure(): Scene {
    const { clientWidth: width, clientHeight: height } = this.canvas
    // Mehr als doppelte Auflösung sieht man nicht, sie kostet auf Handys aber viel Leistung.
    const ratio = Math.min(2, devicePixelRatio)
    this.canvas.width = Math.round(width * ratio)
    this.canvas.height = Math.round(height * ratio)
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

    const keyboardHeight = Math.max(52, Math.min(width * 0.115, height * 0.24))
    const floor = height - keyboardHeight - FELT
    this.background = this.ctx.createLinearGradient(0, 0, 0, floor)
    this.background.addColorStop(0, '#000000')
    this.background.addColorStop(1, '#0b0a10')
    this.ivory = this.ctx.createLinearGradient(0, floor, 0, height)
    this.ivory.addColorStop(0, '#4b474a')
    this.ivory.addColorStop(0.7, '#8f8988')
    this.ivory.addColorStop(1, '#a8a19d')
    this.ebony = this.ctx.createLinearGradient(0, floor, 0, floor + keyboardHeight * 0.63)
    this.ebony.addColorStop(0, '#050507')
    this.ebony.addColorStop(0.88, '#17161b')
    this.ebony.addColorStop(1, '#2b292f')
    return {
      width,
      top: this.header.offsetHeight,
      floor,
      layout: createLayout(width, keyboardHeight),
      calm: this.reducedMotion.matches,
      detail: this.scene?.detail ?? 1,
      palette: this.scene?.palette ?? PALETTES[0]!,
    }
  }

  /** Abgedunkelte Klaviatur, beleuchtet nur vom Licht der klingenden Töne. */
  private drawKeyboard(voices: readonly Voice[], palette: Palette): void {
    const { ctx } = this
    const { layout, floor, width } = this.scene
    const y = floor + FELT
    const pressed = new Map<number, Voice>()
    for (const v of voices) if (v.released === null) pressed.set(v.note, v)

    ctx.fillStyle = '#060508'
    ctx.fillRect(0, y, width, layout.height)
    ctx.fillStyle = this.ivory
    for (const key of layout.keys) {
      if (!key.black) ctx.fillRect(key.x + 0.5, y, key.width - 1, layout.height)
    }

    ctx.save()
    ctx.beginPath()
    ctx.rect(0, floor, width, FELT + layout.height)
    ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    // Streulicht fällt auch auf die Nachbartasten.
    for (const v of voices) {
      const { center, width: keyWidth } = keyFor(layout, v.note)
      drawLight(ctx, palette.glow(v.note), center, y, keyWidth * 6, lightOf(v) * 0.9, layout.height * 1.15)
    }
    ctx.restore()
    for (const key of layout.keys) {
      const voice = pressed.get(key.note)
      if (voice && !key.black) this.illuminate(key, voice, palette, y, layout.height)
    }

    for (const key of layout.keys) {
      if (!key.black) continue
      ctx.fillStyle = this.ebony
      ctx.beginPath()
      ctx.roundRect(key.x, y, key.width, layout.blackHeight, [0, 0, 2, 2])
      ctx.fill()
      const voice = pressed.get(key.note)
      if (voice) this.illuminate(key, voice, palette, y, layout.blackHeight)
    }

    // Der rote Filzstreifen hinter den Tasten
    ctx.fillStyle = '#6d1426'
    ctx.fillRect(0, floor, width, FELT)
  }

  /** Eine gedrückte Taste: am Anschlag weißglühend, nach vorne auslaufend. */
  private illuminate(key: Key, voice: Voice, palette: Palette, y: number, height: number): void {
    const { ctx } = this
    const light = lightOf(voice)
    const gradient = ctx.createLinearGradient(0, y, 0, y + height)
    gradient.addColorStop(0, `rgba(255, 250, 228, ${light})`)
    gradient.addColorStop(0.3, palette.color(voice.note, light * 0.9))
    gradient.addColorStop(1, palette.color(voice.note, light * 0.3))
    ctx.fillStyle = gradient
    ctx.fillRect(key.x + 0.5, y, key.width - 1, height)
  }

  private drawFlares(voices: readonly Voice[], palette: Palette, time: number): void {
    const { ctx } = this
    const { layout, floor, calm, width } = this.scene
    const size = Math.max(5, Math.min(13, width / 105))
    ctx.globalCompositeOperation = 'lighter'
    for (const v of voices) drawFlare(ctx, palette, v, keyFor(layout, v.note).center, floor, size, time, calm)
    ctx.globalCompositeOperation = 'source-over'
  }
}
