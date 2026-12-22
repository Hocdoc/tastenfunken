import type { MidiMessage } from './midi-message'

export interface TimedMessage {
  /** Sekunden ab Beginn des Stücks */
  at: number
  message: MidiMessage
}

/**
 * Beethoven, „Für Elise“ WoO 59, Takte 1 bis 22, der A-Teil mit Wiederholung.
 * Jedes Zeichen ist ein Sechzehntel: Notenname (B4 ist das deutsche h'), „-“ hält den Ton,
 * „.“ ist eine Pause. Notentext nach der gemeinfreien Ausgabe des Mutopia Project.
 */
const PICKUP = { right: 'E5 D#5', left: '. .' }
const THEME = {
  right: `E5 D#5 E5 B4 D5 C5 | A4 - . C4 E4 A4 | B4 - . E4 G#4 B4 | C5 - . E4 E5 D#5
        | E5 D#5 E5 B4 D5 C5 | A4 - . C4 E4 A4 | B4 - . E4 C5 B4`,
  left: ` .  .   .  .  .  .  | A2 E3 A3 . . . | E2 E3 G#3 . . . | A2 E3 A3 . . .
        | .  .   .  .  .  .  | A2 E3 A3 . . . | E2 E3 G#3 . . .`,
}
const TO_REPEAT = { right: 'A4 - - - E5 D#5', left: 'A2 E3 A3 . . .' }
const TO_MIDDLE = { right: 'A4 - . B4 C5 D5', left: 'A2 E3 A3 . . .' }
const MIDDLE = {
  right: `E5 - - G4 F5 E5 | D5 - - F4 E5 D5 | C5 - - E4 D5 C5
        | B4 - . E4 E5 . | . E5 E6 . . D#5 | E5 . . D#5 E5 D#5`,
  left: ` C3 G3 C4 . . .  | G2 G3 B3 . . .  | A2 E3 A3 . . .
        | E2 E3 E4 . . E4 | E5 . . D#5 E5 . | . D#5 E5 . . .`,
}
const END = { right: 'A4 - - - - -', left: 'A2 E3 A3 - - -' }

const FORM = [PICKUP, THEME, TO_REPEAT, THEME, TO_MIDDLE, MIDDLE, THEME, END]
const BAR = 6
const PICKUP_STEPS = 2
/** Dauer eines Sechzehntels bei Viertel = 72 */
const STEP = 60 / 72 / 4

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function noteNumber(name: string): number {
  const octave = Number(name.at(-1))
  return 12 * (octave + 1) + SEMITONES[name[0]!]! + (name[1] === '#' ? 1 : 0)
}

function steps(hand: 'right' | 'left'): string[] {
  return FORM.flatMap((part) => part[hand].split(/[\s|]+/).filter(Boolean))
}

/** Töne einer Hand mit Beginn und Länge in Sechzehnteln. */
export function voiceOf(hand: 'right' | 'left'): { note: number; step: number; length: number }[] {
  const all = steps(hand)
  return all.flatMap((name, step) => {
    if (name === '.' || name === '-') return []
    let length = 1
    while (all[step + length] === '-') length++
    return [{ note: noteNumber(name), step, length }]
  })
}

export function createDemo(): TimedMessage[] {
  const total = steps('right').length
  const right = voiceOf('right')
  const left = voiceOf('left')

  // Zeitpunkt jedes Sechzehntels: in den Oktavsprüngen und am Schluss etwas gedehnt.
  const middleEnd = total - 8 * BAR
  const times = [0]
  for (let i = 0; i < total; i++) {
    const beforeReturn = middleEnd - i
    const stretch = i >= total - BAR - 3 ? 1.35 : beforeReturn > 0 && beforeReturn <= 2 * BAR ? 1.12 : 1
    times.push(times[i]! + STEP * stretch)
  }

  const events: TimedMessage[] = []
  const add = (voice: typeof right, loudness: number) => {
    for (const { note, step, length } of voice) {
      // Die Melodie wird zur Höhe hin lauter, der Taktanfang leicht betont.
      const accent = (step - PICKUP_STEPS) % BAR === 0 ? 0.1 : 0
      const velocity = loudness + accent + (note - 60) * 0.007
      const start = times[step]!
      const end = times[step + length]!
      events.push({ at: start, message: { type: 'noteOn', note, velocity } })
      events.push({ at: end - 0.015, message: { type: 'noteOff', note } })
    }
  }
  add(right, 0.5)
  add(left, 0.45)

  // Pedal wie in den Noten: in jedem Takt mit gebrochenem Bassakkord, kurz vor dem nächsten hoch.
  for (const { note, step } of left) {
    if (note >= 52 || (step - PICKUP_STEPS) % BAR !== 0) continue
    const last = step + BAR >= total
    events.push({ at: times[step]!, message: { type: 'sustain', down: true } })
    events.push({ at: last ? times[total]! + 1.5 : times[step + BAR - 1]!, message: { type: 'sustain', down: false } })
  }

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
