import type { Finger } from '../game/fingers'

/** Dreiklänge in Grundstellung greift die rechte Hand mit Daumen, Mittelfinger und kleinem Finger. */
export const CHORD_FINGERS: readonly Finger[] = [1, 3, 5]

export interface Chord {
  /** Kurzform nach deutscher Schreibweise: Dur groß, Moll klein */
  short: string
  name: string
  minor: boolean
  /** Grundton, Terz, Quinte, alle zwischen C4 und E5 */
  notes: readonly [number, number, number]
}

const chord = (short: string, ...notes: [number, number, number]): Chord => {
  const minor = short === short.toLowerCase()
  return { short, name: `${short}-${minor ? 'Moll' : 'Dur'}`, minor, notes }
}

export const CHORDS = {
  C: chord('C', 60, 64, 67),
  d: chord('d', 62, 65, 69),
  e: chord('e', 64, 67, 71),
  F: chord('F', 65, 69, 72),
  G: chord('G', 67, 71, 74),
  a: chord('a', 69, 72, 76),
}

type ChordId = keyof typeof CHORDS

export interface WonderLevel {
  id: string
  name: string
  hint: string
  /** So viele Töne des Akkords sind gefragt, vom Grundton aufwärts. */
  size: 1 | 2 | 3
  chords: readonly Chord[]
}

const song = (ids: string): Chord[] => ids.split(' ').map((id) => CHORDS[id as ChordId])

/** Die Folgen klingen auch als Begleitung gut und enden auf C-Dur. */
export const LEVELS: readonly WonderLevel[] = [
  { id: 'wunder-1', name: 'Einzelne Töne', hint: 'Für den Anfang', size: 1, chords: song('C G a F C F G C a F G C') },
  { id: 'wunder-2', name: 'Zwei Töne', hint: 'Grundton und Terz', size: 2, chords: song('C G a F C G F C a e F C F G C') },
  { id: 'wunder-3', name: 'Dreiklänge', hint: 'Sechs Akkorde in Dur und Moll', size: 3, chords: song('C G a F C G F G a e F C d G a F G C') },
]
