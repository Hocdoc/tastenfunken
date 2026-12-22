import type { MidiMessage } from './midi-message'

export interface TimedMessage {
  /** Sekunden ab Beginn des Stücks */
  at: number
  message: MidiMessage
}

/** J. S. Bach, Präludium C-Dur BWV 846. Je Takt fünf Töne, die als Muster gebrochen werden. */
const BARS = `
60 64 67 72 76|60 62 69 74 77|59 62 67 74 77|60 64 67 72 76|60 64 69 76 81|60 62 66 69 74|59 62 67 74 79
59 60 64 67 72|57 60 64 67 72|50 57 62 66 72|55 59 62 67 71|55 58 64 67 73|53 57 62 69 74|53 56 62 65 71
52 55 60 67 72|52 53 57 60 65|50 53 57 60 65|43 50 55 59 65|48 52 55 60 64|48 55 58 60 64|41 53 57 60 64
42 48 57 60 64|44 53 59 60 62|43 53 55 59 62|43 52 55 60 64|43 50 55 60 65|43 50 55 59 65|43 51 57 60 66
43 52 55 60 67|43 50 55 60 65|43 50 55 59 65|36 48 55 58 64`
  .trim()
  .split(/[|\n]/)
  .map((bar) => bar.split(' ').map(Number))

const PATTERN = [0, 1, 2, 3, 4, 2, 3, 4, 0, 1, 2, 3, 4, 2, 3, 4]
const ENDING = [
  [36, 48, 53, 57, 60, 65, 60, 57, 60, 57, 53, 57, 53, 50, 53, 50],
  [36, 47, 67, 71, 74, 77, 74, 71, 74, 71, 67, 71, 62, 65, 64, 62],
]
const FINAL_CHORD = [36, 48, 64, 67, 72]
const STEP = 0.2

export function createDemo(): TimedMessage[] {
  const events: TimedMessage[] = []
  const play = (note: number, at: number, length: number, velocity: number) => {
    events.push({ at, message: { type: 'noteOn', note, velocity } })
    events.push({ at: at + length, message: { type: 'noteOff', note } })
  }
  const bars = [...BARS.map((bar) => PATTERN.map((i) => bar[i]!)), ...ENDING]
  bars.forEach((bar, index) => {
    const start = index * 16 * STEP
    events.push({ at: start, message: { type: 'sustain', down: false } })
    events.push({ at: start + 0.06, message: { type: 'sustain', down: true } })
    // Weiter Spannungsbogen über das ganze Stück
    const swell = 0.42 + 0.35 * Math.sin((index / bars.length) * Math.PI * 3) ** 2
    bar.forEach((note, i) => {
      const accent = i % 8 === 0 ? 0.18 : i % 8 === 4 ? 0.08 : 0
      play(note, start + i * STEP, i % 8 < 2 ? STEP * (7 - (i % 8)) : STEP * 0.9, swell + accent)
    })
  })
  const end = bars.length * 16 * STEP
  events.push({ at: end, message: { type: 'sustain', down: false } })
  for (const note of FINAL_CHORD) play(note, end, 4, 0.7)
  // Bei gleicher Zeit zuerst loslassen, dann anschlagen.
  const order = (m: MidiMessage) => (m.type === 'noteOn' ? 1 : 0)
  return events.sort((a, b) => a.at - b.at || order(a.message) - order(b.message))
}

/** Spielt Ereignisse im Takt der Bildschleife ab. */
export class Player {
  private position = 0
  private next = 0

  constructor(
    private readonly events: readonly TimedMessage[],
    private readonly onMessage: (message: MidiMessage) => void,
  ) {}

  /** Liefert false, sobald alles gespielt ist. */
  advance(dt: number): boolean {
    this.position += dt
    while (this.next < this.events.length && this.events[this.next]!.at <= this.position) {
      this.onMessage(this.events[this.next++]!.message)
    }
    return this.next < this.events.length
  }
}
