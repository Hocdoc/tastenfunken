import type { Level, Tone } from './levels'

/** Alle Lieder des Spiels stehen in Tonarten mit Kreuzen, daher Dis statt Es. */
export const SHARP_NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H']
const STEPS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]
/** Stufe der Mittellinie (H4). Ab hier zeigen die Hälse nach unten. */
const MIDDLE = 6

/** Stufe im Notensystem, gezählt ab C4. Die unterste Linie (E4) ist Stufe 2. */
export function staffStep(note: number): number {
  return (Math.floor(note / 12) - 5) * 7 + STEPS[note % 12]!
}

export function isSharp(note: number): boolean {
  return SHARP_NAMES[note % 12]!.length > 1
}

export interface Sign {
  tone: Tone
  /** Position in der Melodie */
  index: number
  step: number
  sharp: boolean
  stemUp: boolean
}

export interface Rest {
  at: number
  /** Wert in Vierteln */
  value: number
}

export interface Score {
  /** Töne, die ein Balken verbindet, oder einzelne Noten */
  groups: Sign[][]
  rests: Rest[]
}

/** Ordnet die Melodie zu Noten, Balkengruppen und Pausen. */
export function engrave({ melody, bars }: Level): Score {
  const groups: Sign[][] = []
  const rests: Rest[] = []
  const barOf = (at: number) => bars.filter((bar) => bar <= at + 1e-6).length

  melody.forEach((tone, index) => {
    const before = melody[index - 1]
    const quarter = tone.length / tone.value
    const gap = before ? (tone.at - before.at - before.length) / quarter : 0
    if (gap > 0.1) rests.push({ at: before!.at + before!.length, value: Math.round(gap * 4) / 4 })

    const step = staffStep(tone.note)
    const sign = { tone, index, step, sharp: isSharp(tone.note), stemUp: step < MIDDLE }
    const group = groups.at(-1)
    const joins =
      group && before && gap <= 0.1 && tone.value < 1 && before.value === tone.value && barOf(before.at) === barOf(tone.at)
    // Ohne Takte endet ein Balken nach einem Viertel.
    if (joins && (bars.length > 0 || group.length * tone.value < 1)) group.push(sign)
    else groups.push([sign])
  })

  for (const group of groups) {
    const average = group.reduce((sum, sign) => sum + sign.step, 0) / group.length
    for (const sign of group) sign.stemUp = average < MIDDLE
  }
  return { groups, rests }
}
