import { voiceOf } from '../demo'

/** Tonumfang des Spiels: C4 bis E5. Passt zu einer Kinderhand und zur Computertastatur. */
export const LOWEST = 60
export const HIGHEST = 76

export interface Tone {
  note: number
  /** Sekunden ab Beginn */
  at: number
  length: number
  /** Notenwert in Vierteln */
  value: number
}

export interface Level {
  id: string
  name: string
  hint: string
  /** Im freien Lauf zählt nur tief, mittel oder hoch, im Lied der genaue Ton. */
  exact: boolean
  /** So viel schneller kann der Lauf werden, wenn es gut geht. */
  maxRate: number
  melody: Tone[]
  bass: Tone[]
  /** Zeitpunkte der Taktstriche */
  bars: number[]
}

export interface LevelInfo {
  id: string
  name: string
  hint: string
  create(random?: () => number): Level
}

/** „C4:1“ ist ein C4 mit einem Schlag Länge. */
function parse(score: string, beat: number): Tone[] {
  let beats = 0
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  return score
    .split(/[\s|]+/)
    .filter(Boolean)
    .map((token) => {
      const [name, length] = token.split(':') as [string, string]
      const tone = {
        note: 12 * (Number(name.at(-1)) + 1) + semitones[name[0]!]!,
        at: beats * beat,
        length: Number(length) * beat,
        value: Number(length),
      }
      beats += Number(length)
      return tone
    })
}

const FREE: LevelInfo = {
  id: 'frei',
  name: 'Freier Lauf',
  hint: 'Nur tief, mittel oder hoch',
  create(random = Math.random) {
    // Fünf Töne, die immer zusammenpassen, verteilt auf die drei Bereiche.
    const zones = [[60, 62, 64], [67, 69], [72, 74, 76]]
    const melody: Tone[] = []
    let zone = 0
    let at = 0
    while (melody.length < 50) {
      // Kleine Gruppen in derselben Lage lassen Zeit, die Hand zu versetzen.
      const group = 2 + Math.floor(random() * 3)
      const quick = melody.length > 12 && random() < 0.35
      for (let i = 0; i < group && melody.length < 50; i++) {
        const long = i === group - 1 && random() < 0.35
        const step = long ? 2 : quick ? 0.5 : 1
        const notes = zones[zone]!
        melody.push({ note: notes[Math.floor(random() * notes.length)]!, at, length: step * BEAT_FREE, value: step })
        at += step * BEAT_FREE
      }
      const others = [0, 1, 2].filter((z) => z !== zone)
      zone = others[Math.floor(random() * others.length)]!
      at += BEAT_FREE * (quick ? 0.5 : 0)
      at = Math.ceil(at / BEAT_FREE - 1e-6) * BEAT_FREE
    }
    const bass: Tone[] = []
    const roots = [48, 45, 53, 55]
    for (let i = 0; i * 2 * BEAT_FREE < at; i++) {
      const root = roots[Math.floor(i / 2) % roots.length]!
      bass.push({ note: i % 2 ? root + 7 : root, at: i * 2 * BEAT_FREE, length: 1.9 * BEAT_FREE, value: 2 })
    }
    return { ...this, exact: false, maxRate: 1.6, melody, bass, bars: [] }
  },
}
const BEAT_FREE = 0.8

const DUCKS: LevelInfo = {
  id: 'entchen',
  name: 'Alle meine Entchen',
  hint: 'Sechs Töne, von C bis A',
  create() {
    const beat = 0.62
    const melody = parse(
      `C4:1 D4:1 E4:1 F4:1 | G4:2 G4:2 | A4:1 A4:1 A4:1 A4:1 | G4:4
       A4:1 A4:1 A4:1 A4:1 | G4:4 | F4:1 F4:1 F4:1 F4:1 | E4:2 E4:2 | D4:1 D4:1 D4:1 D4:1 | C4:4`,
      beat,
    )
    const bass = parse(
      `C3:2 G3:2 | C3:2 G3:2 | F3:2 A3:2 | C3:2 G3:2 | F3:2 A3:2 | C3:2 G3:2
       G2:2 G3:2 | C3:2 G3:2 | G2:2 G3:2 | C3:4`,
      beat,
    )
    const bars = Array.from({ length: 9 }, (_, i) => (i + 1) * 4 * beat)
    return { ...this, exact: true, maxRate: 1, melody, bass, bars }
  },
}

const ELISE: LevelInfo = {
  id: 'elise',
  name: 'Für Elise',
  hint: 'Für Geübte',
  create() {
    // Auftakt und die ersten acht Takte, deutlich langsamer als im Original.
    const step = 0.34
    const end = 2 + 8 * 6 - 2
    const bars = Array.from({ length: 8 }, (_, i) => (2 + i * 6) * step)
    const cut = (hand: 'right' | 'left') =>
      voiceOf(hand)
        .filter((n) => n.step < end)
        .map((n) => {
          const length = Math.min(n.length, end - n.step)
          return { note: n.note, at: n.step * step, length: length * step, value: length / 4 }
        })
    return { ...this, exact: true, maxRate: 1, melody: cut('right'), bass: cut('left'), bars }
  },
}

export const LEVELS: readonly LevelInfo[] = [FREE, DUCKS, ELISE]

/** Leeres Level fürs Menü: Man kann schon hüpfen, es kommt aber nichts. */
export const PLAYGROUND: Level = {
  id: 'menue',
  name: '',
  hint: '',
  exact: false,
  maxRate: 1,
  melody: [{ note: LOWEST, at: Number.MAX_SAFE_INTEGER, length: 0, value: 1 }],
  bass: [],
  bars: [],
}
