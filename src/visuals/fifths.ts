import { chordName, FIFTHS, NOTE_NAMES } from '../chord'
import { drawLight, EMBER } from '../color'
import { FIRST_NOTE } from '../keyboard-layout'
import type { Frame, Visual } from './visual'

const FONT = '"Bricolage Grotesque Variable", sans-serif'
const AUDIBLE = 0.05
const ECHO_SECONDS = 2.2

interface Shape {
  classes: number[]
  note: number
  time: number
}

function angleOf(pitchClass: number): number {
  return (FIFTHS.indexOf(pitchClass) / 12) * Math.PI * 2 - Math.PI / 2
}

/**
 * Harmonien als Form: Verwandte Töne liegen nebeneinander, deshalb ergibt jede
 * Akkordart ihre eigene Figur. Innen liegen die tiefen, außen die hohen Töne.
 */
export class Fifths implements Visual {
  readonly palette = EMBER
  private echoes: Shape[] = []
  private current: Shape | null = null

  draw({ ctx, time, voices, width, floor, top, calm }: Frame): void {
    const cx = width / 2
    const cy = (top + floor) / 2
    const radius = Math.min(width * 0.4, (floor - top) * 0.4)

    const audible = voices.filter((v) => v.level > AUDIBLE)
    const classes = FIFTHS.filter((pc) => audible.some((v) => v.note % 12 === pc))
    this.track(classes, audible.length ? audible[audible.length - 1]!.note : 60, time)

    ctx.strokeStyle = 'rgba(214, 210, 204, 0.2)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.stroke()

    ctx.globalCompositeOperation = 'lighter'
    for (const echo of this.echoes) {
      const age = (time - echo.time) / ECHO_SECONDS
      const r = calm ? radius : radius * (1 + age * 0.5)
      this.outline(ctx, echo.classes, cx, cy, r)
      ctx.strokeStyle = this.palette.color(echo.note, 0.4 * (1 - age))
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
    if (this.current && classes.length > 1) {
      this.outline(ctx, classes, cx, cy, radius)
      ctx.fillStyle = this.palette.color(this.current.note, 0.14)
      ctx.fill()
      ctx.strokeStyle = this.palette.color(this.current.note, 0.9)
      ctx.lineWidth = 2.5
      ctx.lineJoin = 'round'
      ctx.stroke()
    }
    for (const v of audible) {
      const angle = angleOf(v.note % 12)
      const r = radius * (0.25 + 0.75 * Math.min(1, Math.max(0, (v.note - FIRST_NOTE) / 87)))
      const x = cx + Math.cos(angle) * r
      const y = cy + Math.sin(angle) * r
      drawLight(ctx, this.palette.glow(v.note), x, y, radius * (0.16 + 0.24 * v.level), 0.3 + v.level)
      drawLight(ctx, this.palette.glow(v.note), cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, radius * 0.2, v.level)
    }
    ctx.globalCompositeOperation = 'source-over'

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const labelSize = Math.max(14, radius * 0.1)
    for (const pc of FIFTHS) {
      const active = classes.includes(pc)
      ctx.font = `${active ? 700 : 500} ${labelSize}px ${FONT}`
      ctx.fillStyle = active ? '#f4ecd8' : 'rgba(200, 196, 190, 0.65)'
      const r = radius + labelSize * 1.25
      ctx.fillText(NOTE_NAMES[pc]!, cx + Math.cos(angleOf(pc)) * r, cy + Math.sin(angleOf(pc)) * r)
    }

    const chord = chordName(audible.map((v) => v.note))
    if (chord) {
      ctx.font = `700 ${Math.max(20, radius * 0.2)}px ${FONT}`
      ctx.lineWidth = 6
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(4, 4, 8, 0.75)'
      ctx.strokeText(chord, cx, cy)
      ctx.fillStyle = '#f4ecd8'
      ctx.fillText(chord, cx, cy)
    }
  }

  /** Merkt sich verlassene Akkordformen, damit sie nachhallen. */
  private track(classes: number[], note: number, time: number): void {
    const changed = classes.join() !== (this.current?.classes.join() ?? '')
    if (changed) {
      if (this.current && this.current.classes.length > 2) this.echoes.push({ ...this.current, time })
      this.current = classes.length ? { classes, note, time } : null
    }
    this.echoes = this.echoes.filter((e) => time - e.time < ECHO_SECONDS).slice(-8)
  }

  private outline(ctx: CanvasRenderingContext2D, classes: number[], cx: number, cy: number, r: number): void {
    ctx.beginPath()
    for (const pc of classes) ctx.lineTo(cx + Math.cos(angleOf(pc)) * r, cy + Math.sin(angleOf(pc)) * r)
    ctx.closePath()
  }
}
