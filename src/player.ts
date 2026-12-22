import type { MidiMessage } from './midi-message'

export interface TimedMessage {
  /** Sekunden ab Beginn des Stücks */
  at: number
  message: MidiMessage
}

/** Spielt Ereignisse im Takt der Bildschleife ab. */
export class Player {
  private readonly events: readonly TimedMessage[]
  /** late: wie viele Sekunden das Ereignis beim Aufruf schon zurückliegt */
  private readonly onMessage: (message: MidiMessage, late: number) => void
  private position = 0
  private next = 0

  constructor(events: readonly TimedMessage[], onMessage: (message: MidiMessage, late: number) => void) {
    this.events = events
    this.onMessage = onMessage
  }

  /** Liefert false, sobald alles gespielt ist. */
  advance(dt: number): boolean {
    this.position += dt
    while (this.next < this.events.length && this.events[this.next]!.at <= this.position) {
      const { at, message } = this.events[this.next++]!
      this.onMessage(message, this.position - at)
    }
    return this.next < this.events.length
  }
}
