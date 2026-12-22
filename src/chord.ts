/** Tonklassen in Quinten geordnet, mit C beginnend. */
export const FIFTHS = Array.from({ length: 12 }, (_, i) => (i * 7) % 12)

/** Notennamen mit Kreuz und deutschem H, Index: Tonklasse. */
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H']

const minor = (name: string) => name.toLowerCase()

const CHORDS: { intervals: number[]; name: (root: string) => string }[] = [
  { intervals: [0, 4, 7], name: (r) => `${r}-Dur` },
  { intervals: [0, 3, 7], name: (r) => `${minor(r)}-Moll` },
  { intervals: [0, 4, 7, 10], name: (r) => `${r}7` },
  { intervals: [0, 4, 7, 11], name: (r) => `${r}maj7` },
  { intervals: [0, 3, 7, 10], name: (r) => `${minor(r)}-Moll 7` },
  { intervals: [0, 3, 6], name: (r) => `${r} vermindert` },
  { intervals: [0, 3, 6, 9], name: (r) => `${r} vermindert 7` },
  { intervals: [0, 4, 8], name: (r) => `${r} übermäßig` },
]

/** Benennt den Akkord aus den klingenden Noten, oder null, wenn keiner passt. */
export function chordName(notes: readonly number[]): string | null {
  if (notes.length < 3) return null
  const classes = new Set(notes.map((n) => n % 12))
  const bass = Math.min(...notes) % 12
  // Zuerst den Basston als Grundton prüfen, damit symmetrische Akkorde eindeutig bleiben.
  for (const root of [bass, ...[...classes].filter((c) => c !== bass)]) {
    for (const { intervals, name } of CHORDS) {
      if (intervals.length === classes.size && intervals.every((i) => classes.has((root + i) % 12))) {
        return name(NOTE_NAMES[root]!)
      }
    }
  }
  return null
}
