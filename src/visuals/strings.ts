import { FIRST_NOTE, keyFor, type Key } from '../keyboard-layout'
import type { Voice } from '../voices'
import type { Frame, Visual } from './visual'

const SEGMENTS = 28

/** Saitenlänge als Anteil der Höhe, geschwungen wie der Rahmen eines Flügels. t: 0 links, 1 rechts. */
function stringLength(t: number): number {
  return 0.14 + 0.8 * Math.exp(-2.4 * t) + 0.05 * Math.sin(t * Math.PI)
}

/** 88 Saiten wie im Flügel. Angeschlagene Saiten schwingen aus. */
export class Strings implements Visual {
  draw({ ctx, time, voices, layout, floor, top, calm, palette }: Frame): void {
    const height = floor - top
    const topOf = (key: Key) => floor - height * stringLength(key.center / layout.width)

    // Lauteste Stimme je Note, damit eine Saite nur einmal gezeichnet wird.
    const sounding = new Map<number, Voice>()
    for (const v of voices) {
      const note = keyFor(layout, v.note).note
      if (v.level > (sounding.get(note)?.level ?? 0)) sounding.set(note, v)
    }

    const rim = ctx.createLinearGradient(0, 0, layout.width, 0)
    for (let i = 0; i <= 8; i++) rim.addColorStop(i / 8, palette.color(FIRST_NOTE + Math.round((i / 8) * 87), 0.85))
    ctx.strokeStyle = rim
    ctx.lineWidth = 3
    ctx.beginPath()
    for (const key of layout.keys) ctx.lineTo(key.center, topOf(key))
    ctx.stroke()

    for (const key of layout.keys) {
      if (sounding.has(key.note)) continue
      // Bass-Saiten sind mit Kupfer umsponnen, die übrigen aus blankem Stahl.
      const wound = key.note < 47
      ctx.strokeStyle = wound ? 'rgba(196, 116, 66, 0.42)' : 'rgba(206, 204, 214, 0.22)'
      ctx.lineWidth = wound ? 1.6 : 1
      ctx.beginPath()
      ctx.moveTo(key.center, topOf(key))
      ctx.lineTo(key.center, floor)
      ctx.stroke()
    }

    ctx.globalCompositeOperation = 'lighter'
    for (const [note, voice] of sounding) {
      const key = keyFor(layout, note)
      const { center } = key
      const y0 = topOf(key)
      const length = floor - y0
      const amplitude = Math.min(26, 5 + layout.width / 70) * voice.level
      const omega = 2 * Math.PI * (5 + ((note - FIRST_NOTE) / 87) * 7)
      const phase = (time - voice.start) * omega

      const trace = (scale: (s: number) => number, reverse = false) => {
        for (let i = 0; i <= SEGMENTS; i++) {
          const s = (reverse ? SEGMENTS - i : i) / SEGMENTS
          ctx.lineTo(center + scale(s), y0 + s * length)
        }
      }

      // Das Auge sieht eine schwingende Saite als unscharfen Bauch.
      ctx.fillStyle = palette.color(voice.note - 14, 0.16 + 0.26 * voice.level)
      ctx.beginPath()
      trace((s) => amplitude * Math.sin(Math.PI * s))
      trace((s) => -amplitude * Math.sin(Math.PI * s), true)
      ctx.fill()

      ctx.strokeStyle = palette.color(voice.note)
      ctx.beginPath()
      trace((s) =>
        calm
          ? 0
          : amplitude *
            (0.75 * Math.sin(Math.PI * s) * Math.sin(phase) +
              0.25 * Math.sin(2 * Math.PI * s) * Math.sin(phase * 2)),
      )
      // Drei Striche übereinander ergeben einen leuchtenden Draht.
      for (const [extra, alpha] of [[14, 0.1], [5, 0.25], [0, 1]] as const) {
        ctx.globalAlpha = alpha * (0.4 + 0.6 * voice.level)
        ctx.lineWidth = 1.4 + voice.level * (1.6 + extra)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
