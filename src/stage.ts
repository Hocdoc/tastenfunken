import { drawGlow, noteColor } from './color'
import { createLayout, keyAt, keyFor, type Key } from './keyboard-layout'
import type { Scene, Visual } from './visuals/visual'
import type { Voice } from './voices'

const FELT = 5

/** Zeichenfläche: Hintergrund, aktuelle Visualisierung und Klaviatur. */
export class Stage {
  scene: Scene
  private readonly ctx: CanvasRenderingContext2D
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  private background!: CanvasGradient

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly header: HTMLElement,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.scene = this.measure()
    const observer = new ResizeObserver(() => (this.scene = this.measure()))
    observer.observe(canvas)
    observer.observe(header)
    this.reducedMotion.addEventListener('change', () => (this.scene = this.measure()))
  }

  draw(visual: Visual, voices: readonly Voice[], time: number, dt: number): void {
    const { ctx, scene } = this
    ctx.fillStyle = this.background
    ctx.fillRect(0, 0, scene.width, scene.floor + FELT + scene.layout.height)
    visual.draw({ ...scene, ctx, voices, time, dt })
    this.drawKeyboard(voices)
  }

  keyAt(clientX: number, clientY: number): Key | null {
    const rect = this.canvas.getBoundingClientRect()
    const { layout, floor } = this.scene
    return keyAt(layout, clientX - rect.left, clientY - rect.top - floor - FELT)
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
    this.background.addColorStop(0, '#10193e')
    this.background.addColorStop(1, '#1d2b66')
    return {
      width,
      top: this.header.offsetHeight,
      floor,
      layout: createLayout(width, keyboardHeight),
      calm: this.reducedMotion.matches,
    }
  }

  private drawKeyboard(voices: readonly Voice[]): void {
    const { ctx } = this
    const { layout, floor, width } = this.scene
    const y = floor + FELT
    const pressed = new Map<number, Voice>()
    for (const v of voices) if (v.released === null) pressed.set(v.note, v)

    ctx.fillStyle = '#0a1029'
    ctx.fillRect(0, y, width, layout.height)

    for (const key of layout.keys) {
      if (key.black) continue
      const voice = pressed.get(key.note)
      ctx.fillStyle = '#f4ecd8'
      ctx.fillRect(key.x + 0.5, y, key.width - 1, layout.height)
      if (voice) this.tint(key, voice, y, layout.height)
    }
    for (const key of layout.keys) {
      if (!key.black) continue
      const voice = pressed.get(key.note)
      ctx.fillStyle = '#141a33'
      ctx.beginPath()
      ctx.roundRect(key.x, y, key.width, layout.blackHeight, [0, 0, 2, 2])
      ctx.fill()
      if (voice) this.tint(key, voice, y, layout.blackHeight)
    }

    // Der rote Filzstreifen hinter den Tasten. Er leuchtet, solange ein Ton klingt.
    ctx.fillStyle = '#b3243f'
    ctx.fillRect(0, floor, width, FELT)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, floor, width, FELT)
    ctx.clip()
    ctx.globalCompositeOperation = 'lighter'
    for (const v of voices) drawGlow(ctx, v.note, keyFor(layout, v.note).center, floor + FELT / 2, 26, v.level * 1.4)
    ctx.restore()
  }

  private tint(key: Key, voice: Voice, y: number, height: number): void {
    const { ctx } = this
    const gradient = ctx.createLinearGradient(0, y, 0, y + height)
    gradient.addColorStop(0, noteColor(voice.note, 1))
    gradient.addColorStop(1, noteColor(voice.note, 0.55 + 0.45 * voice.velocity))
    ctx.fillStyle = gradient
    ctx.fillRect(key.x + 0.5, y, key.width - 1, height)
  }
}
