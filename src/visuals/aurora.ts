import type { Palette } from '../color'
import { keyFor } from '../keyboard-layout'
import type { Frame, Visual } from './visual'

const curtains = new WeakMap<Palette, Map<number, HTMLCanvasElement>>()

/** Lichtvorhang einer Note: seitlich weich, unten hell und nach oben in eine andere Farbe auslaufend. */
function curtain(palette: Palette, note: number): HTMLCanvasElement {
  let sprites = curtains.get(palette)
  if (!sprites) curtains.set(palette, (sprites = new Map()))
  let sprite = sprites.get(note)
  if (!sprite) {
    sprite = document.createElement('canvas')
    sprite.width = 64
    sprite.height = 256
    const ctx = sprite.getContext('2d')!
    const up = ctx.createLinearGradient(0, 256, 0, 0)
    up.addColorStop(0, palette.color(note, 0.5))
    up.addColorStop(0.08, palette.color(note))
    up.addColorStop(0.45, palette.color(note + 16, 0.6))
    up.addColorStop(1, palette.color(note + 30, 0))
    ctx.fillStyle = up
    ctx.fillRect(0, 0, 64, 256)
    ctx.globalCompositeOperation = 'destination-in'
    const across = ctx.createLinearGradient(0, 0, 64, 0)
    for (let i = 0; i <= 8; i++) {
      const d = (i / 8 - 0.5) * 2
      across.addColorStop(i / 8, `rgba(0, 0, 0, ${Math.exp(-d * d * 5) * (1 - d * d)})`)
    }
    ctx.fillStyle = across
    ctx.fillRect(0, 0, 64, 256)
    sprites.set(note, sprite)
  }
  return sprite
}

/** Ruhige Lichtvorhänge, die langsam aufziehen und lange nachleuchten. */
export class Aurora implements Visual {
  private readonly light = new Float32Array(128)

  draw({ ctx, time, dt, voices, layout, floor, width, calm, palette }: Frame): void {
    const target = new Float32Array(128)
    for (const v of voices) target[v.note] = Math.max(target[v.note]!, v.level)

    ctx.save()
    const base = ctx.getTransform()
    ctx.globalCompositeOperation = 'lighter'
    for (let note = 0; note < 128; note++) {
      const goal = target[note]!
      const now = this.light[note]!
      const light = now + (goal - now) * (1 - Math.exp(-dt / (goal > now ? 0.12 : 1.8)))
      this.light[note] = light
      if (light < 0.01) continue

      const { center } = keyFor(layout, note)
      const sway = calm ? 0 : 1
      const w = Math.max(50, width * 0.085)
      for (let layer = 0; layer < 3; layer++) {
        const t = time * (0.35 + layer * 0.17) + note * 0.37 + layer * 2.1
        const h = floor * (0.45 + 0.5 * light) * (1 - layer * 0.16 + 0.06 * sway * Math.sin(t * 1.7))
        const lean = sway * Math.sin(t) * 0.09
        ctx.setTransform(base)
        ctx.transform(1, 0, -lean, 1, center, floor)
        ctx.globalAlpha = Math.min(1, light * (0.42 - layer * 0.1))
        const layerWidth = w * (0.8 + layer * 0.9)
        ctx.drawImage(curtain(palette, note), -layerWidth / 2, -h, layerWidth, h)
      }
    }
    ctx.restore()
  }
}
