import { drawLight, type Palette } from '../color'
import type { Level } from './levels'
import { engrave, staffStep, type Rest, type Score, type Sign } from './notation'
import type { Coin, Run } from './run'

/** Umriss des Violinschlüssels nach der gemeinfreien Datei „GClef.svg“ auf Wikimedia Commons */
const CLEF = new Path2D(
  'm12.049 3.5296c0.305 3.1263-2.019 5.6563-4.0772 7.7014-0.9349 0.897-0.155 0.148-0.6437 0.594-0.1022-0.479-0.2986-1.731-0.2802-2.11 0.1304-2.6939 2.3198-6.5875 4.2381-8.0236 0.309 0.5767 0.563 0.6231 0.763 1.8382zm0.651 16.142c-1.232-0.906-2.85-1.144-4.3336-0.885-0.1913-1.255-0.3827-2.51-0.574-3.764 2.3506-2.329 4.9066-5.0322 5.0406-8.5394 0.059-2.232-0.276-4.6714-1.678-6.4836-1.7004 0.12823-2.8995 2.156-3.8019 3.4165-1.4889 2.6705-1.1414 5.9169-0.57 8.7965-0.8094 0.952-1.9296 1.743-2.7274 2.734-2.3561 2.308-4.4085 5.43-4.0046 8.878 0.18332 3.334 2.5894 6.434 5.8702 7.227 1.2457 0.315 2.5639 0.346 3.8241 0.099 0.2199 2.25 1.0266 4.629 0.0925 6.813-0.7007 1.598-2.7875 3.004-4.3325 2.192-0.5994-0.316-0.1137-0.051-0.478-0.252 1.0698-0.257 1.9996-1.036 2.26-1.565 0.8378-1.464-0.3998-3.639-2.1554-3.358-2.262 0.046-3.1904 3.14-1.7356 4.685 1.3468 1.52 3.833 1.312 5.4301 0.318 1.8125-1.18 2.0395-3.544 1.8325-5.562-0.07-0.678-0.403-2.67-0.444-3.387 0.697-0.249 0.209-0.059 1.193-0.449 2.66-1.053 4.357-4.259 3.594-7.122-0.318-1.469-1.044-2.914-2.302-3.792zm0.561 5.757c0.214 1.991-1.053 4.321-3.079 4.96-0.136-0.795-0.172-1.011-0.2626-1.475-0.4822-2.46-0.744-4.987-1.116-7.481 1.6246-0.168 3.4576 0.543 4.0226 2.184 0.244 0.577 0.343 1.197 0.435 1.812zm-5.1486 5.196c-2.5441 0.141-4.9995-1.595-5.6343-4.081-0.749-2.153-0.5283-4.63 0.8207-6.504 1.1151-1.702 2.6065-3.105 4.0286-4.543 0.183 1.127 0.366 2.254 0.549 3.382-2.9906 0.782-5.0046 4.725-3.215 7.451 0.5324 0.764 1.9765 2.223 2.7655 1.634-1.102-0.683-2.0033-1.859-1.8095-3.227-0.0821-1.282 1.3699-2.911 2.6513-3.198 0.4384 2.869 0.9413 6.073 1.3797 8.943-0.5054 0.1-1.0211 0.143-1.536 0.143z',
)
/** Linienabstand und Lage der G-Linie in der Vorlage */
const CLEF_SPACE = 5.75
const CLEF_G = 25.2

const INK = '244, 236, 216'

export interface StaffPlace {
  width: number
  /** Oberste Linie */
  y: number
  /** Abstand der Linien */
  gap: number
  /** Stelle, an der die Figur läuft. Hier wird jede Note gespielt. */
  playheadX: number
  /** Pixel je Sekunde, wie bei den Münzen */
  speed: number
}

/** Mitlaufende Notenzeile. Jede Note steht genau über ihrer Münze. */
export class Staff {
  private level: Level | null = null
  private score: Score = { groups: [], rests: [] }

  draw(ctx: CanvasRenderingContext2D, palette: Palette, run: Run, place: StaffPlace): void {
    if (this.level !== run.level) {
      this.level = run.level
      this.score = engrave(run.level)
    }
    const { width, y, gap, playheadX, speed } = place
    const bottom = y + 4 * gap
    const xOf = (at: number) => playheadX + (at - run.time) * speed
    const yOf = (step: number) => bottom - ((step - 2) * gap) / 2
    const visible = (x: number) => x > -40 && x < width + 60
    const clefEnd = 12 + gap * 3

    ctx.fillStyle = `rgba(${INK}, 0.045)`
    ctx.fillRect(0, y - gap * 2.2, width, gap * 9.4)
    ctx.strokeStyle = `rgba(${INK}, 0.4)`
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 0; i < 5; i++) {
      const line = Math.round(y + i * gap) + 0.5
      ctx.moveTo(0, line)
      ctx.lineTo(width, line)
    }
    for (const bar of run.level.bars) {
      const x = Math.round(xOf(bar) - gap * 1.8) + 0.5
      if (x < clefEnd || x > width) continue
      ctx.moveTo(x, y)
      ctx.lineTo(x, bottom)
    }
    ctx.stroke()

    // Hier wird gespielt.
    ctx.fillStyle = `rgba(${INK}, 0.5)`
    ctx.fillRect(playheadX - 1, y - gap * 2.2, 2, gap * 9.4)

    // Balken dürfen nicht in den Schlüssel laufen.
    ctx.save()
    ctx.beginPath()
    ctx.rect(clefEnd, 0, width, bottom + gap * 10)
    ctx.clip()
    ctx.lineCap = 'butt'
    for (const rest of this.score.rests) {
      const x = xOf(rest.at)
      if (visible(x)) drawRest(ctx, rest, x, y, gap, fade(x, clefEnd))
    }
    for (const group of this.score.groups) {
      if (!visible(xOf(group[0]!.tone.at)) && !visible(xOf(group.at(-1)!.tone.at))) continue
      this.drawGroup(ctx, palette, run, group, xOf, yOf, gap, clefEnd)
    }

    ctx.restore()

    drawClef(ctx, 10, bottom, gap)
  }

  private drawGroup(
    ctx: CanvasRenderingContext2D,
    palette: Palette,
    run: Run,
    group: Sign[],
    xOf: (at: number) => number,
    yOf: (step: number) => number,
    gap: number,
    clefEnd: number,
  ): void {
    const { stemUp } = group[0]!
    const side = stemUp ? 1 : -1
    const stemX = (sign: Sign) => xOf(sign.tone.at) + side * gap * 0.58
    const beamed = group.length > 1
    // Ein Balken liegt waagrecht, weit genug weg von der äußersten Note.
    const ends = group.map((sign) => yOf(sign.step) - side * gap * 3.2)
    const beamY = stemUp ? Math.min(...ends) : Math.max(...ends)

    group.forEach((sign, i) => {
      const { tone, step } = sign
      const x = xOf(tone.at)
      const y = yOf(step)
      const coin = run.mains[sign.index]!
      const alpha = fade(x, clefEnd) * (coin.state === 'missed' ? 0.25 : 1)
      if (alpha <= 0) return
      const color = inkOf(coin, run, palette)
      if (coin.state === 'caught' || coin === run.next) {
        ctx.globalCompositeOperation = 'lighter'
        drawLight(ctx, palette.glow(tone.note), x, y, gap * 3, alpha * (coin.state === 'caught' ? 0.9 : 0.5))
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.globalAlpha = alpha
      ctx.fillStyle = ctx.strokeStyle = color

      // Hilfslinie für das C unter dem System
      if (step <= 0) ctx.fillRect(x - gap * 1.1, yOf(0) - 0.75, gap * 2.2, 1.5)
      const open = tone.value >= 2
      ctx.beginPath()
      ctx.ellipse(x, y, gap * (open ? 0.56 : 0.64), gap * (open ? 0.4 : 0.47), -0.35, 0, Math.PI * 2)
      if (open) {
        ctx.lineWidth = gap * 0.24
        ctx.stroke()
      } else ctx.fill()
      if (sign.sharp) drawSharp(ctx, x - gap * 1.5, y, gap)
      if (tone.value === 1.5) {
        // Punktierte Viertel. Der Punkt steht immer im Zwischenraum.
        ctx.beginPath()
        ctx.arc(x + gap * 1.15, step % 2 ? y : y - gap * 0.5, gap * 0.2, 0, Math.PI * 2)
        ctx.fill()
      }

      if (tone.value < 4) {
        const end = beamed ? beamY : ends[i]!
        ctx.lineWidth = Math.max(1.2, gap * 0.16)
        ctx.beginPath()
        ctx.moveTo(stemX(sign), y)
        ctx.lineTo(stemX(sign), end)
        ctx.stroke()
        const marks = tone.value <= 0.25 ? 2 : tone.value < 1 ? 1 : 0
        for (let k = 0; k < marks; k++) {
          const at = end + side * k * gap * 0.85
          if (!beamed) drawFlag(ctx, stemX(sign), at, side, gap)
          else if (i > 0) ctx.fillRect(stemX(group[i - 1]!), at - gap * 0.25, stemX(sign) - stemX(group[i - 1]!), gap * 0.5)
        }
      }
      ctx.globalAlpha = 1
    })
  }
}

/** bottom: unterste Linie. Der Schlüssel umschließt die G-Linie darüber. */
function drawClef(ctx: CanvasRenderingContext2D, x: number, bottom: number, gap: number): void {
  const scale = gap / CLEF_SPACE
  ctx.save()
  ctx.translate(x, bottom - gap - CLEF_G * scale)
  ctx.scale(scale, scale)
  ctx.fillStyle = `rgb(${INK})`
  ctx.fill(CLEF)
  ctx.restore()
}

/** Kurzes Notensystem mit einem Akkord als ganze Noten. found: Tonklassen, die schon erklingen */
export function drawChordStaff(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  notes: readonly number[],
  found: ReadonlySet<number>,
  place: { x: number; y: number; width: number; gap: number },
): void {
  const { x, y, width, gap } = place
  const bottom = y + 4 * gap
  ctx.fillStyle = `rgba(${INK}, 0.4)`
  for (let i = 0; i < 5; i++) ctx.fillRect(x, Math.round(y + i * gap), width, 1)
  drawClef(ctx, x + gap * 0.4, bottom, gap)
  const center = x + gap * 3 + (width - gap * 3) / 2
  for (const note of notes) {
    const step = staffStep(note)
    const noteY = bottom - ((step - 2) * gap) / 2
    const lit = found.has(note % 12)
    if (lit) {
      ctx.globalCompositeOperation = 'lighter'
      drawLight(ctx, palette.glow(note), center, noteY, gap * 3, 0.9)
      ctx.globalCompositeOperation = 'source-over'
    }
    ctx.fillStyle = ctx.strokeStyle = lit ? palette.color(note) : `rgb(${INK})`
    if (step <= 0) ctx.fillRect(center - gap * 1.2, noteY - 0.75, gap * 2.4, 1.5)
    ctx.lineWidth = gap * 0.26
    ctx.beginPath()
    ctx.ellipse(center, noteY, gap * 0.62, gap * 0.38, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
}

function inkOf(coin: Coin, run: Run, palette: Palette): string {
  return coin.state === 'caught' || coin === run.next ? palette.color(coin.note) : `rgb(${INK})`
}

/** Links verblassen die Noten, bevor sie den Schlüssel erreichen. */
function fade(x: number, clefEnd: number): number {
  return Math.min(1, Math.max(0, (x - clefEnd) / 24))
}

function drawSharp(ctx: CanvasRenderingContext2D, x: number, y: number, gap: number): void {
  ctx.lineWidth = Math.max(1, gap * 0.14)
  ctx.beginPath()
  for (const side of [-1, 1]) {
    ctx.moveTo(x + side * gap * 0.22, y - gap * (1.15 + side * 0.1))
    ctx.lineTo(x + side * gap * 0.22, y + gap * (1.15 - side * 0.1))
  }
  ctx.stroke()
  ctx.lineWidth = Math.max(1.5, gap * 0.28)
  ctx.beginPath()
  for (const side of [-1, 1]) {
    ctx.moveTo(x - gap * 0.52, y + side * gap * 0.38 + gap * 0.14)
    ctx.lineTo(x + gap * 0.52, y + side * gap * 0.38 - gap * 0.14)
  }
  ctx.stroke()
}

function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, side: number, gap: number): void {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(x + gap * 0.2, y + side * gap * 0.8, x + gap * 0.95, y + side * gap * 1.9)
  ctx.quadraticCurveTo(x + gap * 0.75, y + side * gap * 1.1, x, y + side * gap * 0.75)
  ctx.fill()
}

function drawRest(ctx: CanvasRenderingContext2D, rest: Rest, x: number, top: number, gap: number, alpha: number): void {
  if (alpha <= 0) return
  ctx.globalAlpha = alpha * 0.8
  ctx.strokeStyle = ctx.fillStyle = `rgb(${INK})`
  ctx.beginPath()
  if (rest.value >= 1) {
    // Viertelpause
    ctx.lineWidth = gap * 0.3
    ctx.lineJoin = 'round'
    ctx.moveTo(x - gap * 0.3, top + gap * 0.6)
    ctx.lineTo(x + gap * 0.35, top + gap * 1.4)
    ctx.lineTo(x - gap * 0.25, top + gap * 2)
    ctx.lineTo(x + gap * 0.4, top + gap * 2.8)
    ctx.quadraticCurveTo(x - gap * 0.7, top + gap * 2.5, x + gap * 0.05, top + gap * 3.4)
    ctx.stroke()
  } else {
    // Achtel- oder Sechzehntelpause
    const hooks = rest.value <= 0.25 ? 2 : 1
    ctx.lineWidth = gap * 0.15
    ctx.moveTo(x + gap * 0.5, top + gap * 1.2)
    ctx.lineTo(x - gap * 0.1, top + gap * (2 + hooks))
    ctx.stroke()
    for (let i = 0; i < hooks; i++) {
      const y = top + gap * (1.4 + i)
      const right = x + gap * (0.42 - i * 0.28)
      ctx.beginPath()
      ctx.arc(right - gap * 0.75, y, gap * 0.25, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(right - gap * 0.75, y + gap * 0.2)
      ctx.quadraticCurveTo(right - gap * 0.2, y + gap * 0.25, right, y - gap * 0.15)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}
