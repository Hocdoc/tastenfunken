import type { MidiMessage } from './midi-message'
import type { TimedMessage } from './player'

export interface Recording {
  id: string
  name: string
  /** Zeitpunkt der Aufnahme in Millisekunden seit 1970 */
  created: number
  seconds: number
  events: TimedMessage[]
}

/** Sammelt Ereignisse. Die Stille vor dem ersten und nach dem letzten Ton fällt weg. */
export class Recorder {
  private readonly events: TimedMessage[] = []
  private readonly held = new Set<number>()
  private start: number | null = null
  private last = 0
  private pedal: boolean

  constructor(pedalDown: boolean) {
    this.pedal = pedalDown
  }

  add(message: MidiMessage, time: number): void {
    if (message.type === 'sustain') this.pedal = message.down
    if (this.start === null) {
      if (message.type !== 'noteOn') return
      this.start = time
      if (this.pedal) this.events.push({ at: 0, message: { type: 'sustain', down: true } })
    }
    if (message.type === 'noteOn') this.held.add(message.note)
    if (message.type === 'noteOff') this.held.delete(message.note)
    if (message.type === 'allOff') this.held.clear()
    this.last = Math.max(0, time - this.start)
    this.events.push({ at: this.last, message })
  }

  /** Liefert null, wenn kein Ton gespielt wurde. */
  finish(time: number): { seconds: number; events: TimedMessage[] } | null {
    if (this.start === null) return null
    // Noch gehaltene Töne enden mit der Aufnahme.
    const seconds = this.held.size || this.pedal ? Math.max(this.last, time - this.start) : this.last
    return { seconds, events: [...this.events, { at: seconds, message: { type: 'allOff' } }] }
  }
}

const SUSTAIN = 128
const ALL_OFF = 129

/** Platzsparend als Zahlenreihe: Abstand in Millisekunden, Note oder Steuercode, Wert. */
export function encode(events: readonly TimedMessage[]): number[] {
  const data: number[] = []
  let previous = 0
  for (const { at, message } of events) {
    const time = Math.round(at * 1000)
    data.push(time - previous)
    previous = time
    switch (message.type) {
      case 'noteOn':
        data.push(message.note, Math.max(1, Math.round(message.velocity * 127)))
        break
      case 'noteOff':
        data.push(message.note, 0)
        break
      case 'sustain':
        data.push(SUSTAIN, message.down ? 1 : 0)
        break
      case 'allOff':
        data.push(ALL_OFF, 0)
    }
  }
  return data
}

export function decode(data: readonly number[]): TimedMessage[] {
  const events: TimedMessage[] = []
  let time = 0
  for (let i = 0; i + 2 < data.length; i += 3) {
    time += data[i]!
    const code = data[i + 1]!
    const value = data[i + 2]!
    const message: MidiMessage =
      code === ALL_OFF
        ? { type: 'allOff' }
        : code === SUSTAIN
          ? { type: 'sustain', down: value === 1 }
          : value > 0
            ? { type: 'noteOn', note: code, velocity: value / 127 }
            : { type: 'noteOff', note: code }
    events.push({ at: time / 1000, message })
  }
  return events
}

const PREFIX = 'tastenfunken.recording.'

/** Speichert Aufnahmen im Browser. `save` wirft, wenn der Speicher voll oder gesperrt ist. */
export const recordingStore = {
  save({ events, ...rest }: Recording): void {
    localStorage.setItem(PREFIX + rest.id, JSON.stringify({ version: 1, ...rest, data: encode(events) }))
  },

  remove(id: string): void {
    localStorage.removeItem(PREFIX + id)
  },

  /** Neueste zuerst. Unlesbare Einträge werden übergangen. */
  list(): Recording[] {
    const recordings: Recording[] = []
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(PREFIX)) continue
        const recording = read(localStorage.getItem(key))
        if (recording) recordings.push(recording)
      }
    } catch {
      // Speicher gesperrt, dann gibt es keine Aufnahmen.
    }
    return recordings.sort((a, b) => b.created - a.created)
  },
}

function read(json: string | null): Recording | null {
  try {
    const { version, id, name, created, seconds, data } = JSON.parse(json ?? '')
    if (version !== 1 || !Array.isArray(data)) return null
    return { id, name, created, seconds, events: decode(data) }
  } catch {
    return null
  }
}
