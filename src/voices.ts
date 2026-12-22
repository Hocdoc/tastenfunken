import type { MidiMessage } from './midi-message'

/** Ein angeschlagener Ton, vom Anschlag bis er verklungen ist. Zeiten in Sekunden. */
export interface Voice {
  readonly note: number
  /** Anschlagstärke, 0 bis 1 */
  readonly velocity: number
  readonly start: number
  /** Zeitpunkt, an dem die Taste losgelassen wurde */
  released: number | null
  /** Zeitpunkt, an dem der Dämpfer die Saite stoppt. Mit Haltepedal später als `released`. */
  ended: number | null
  /** Geschätzte aktuelle Lautstärke, 0 bis 1 */
  level: number
}

const SILENT = 0.004
const DAMPED_DECAY = 0.12

/** Tiefe Saiten klingen lange nach, hohe nur kurz. */
function decaySeconds(note: number): number {
  return 6 * Math.exp(-((note - 21) / 87) * 2)
}

/** Hält fest, welche Töne gerade klingen, und berücksichtigt dabei das Haltepedal. */
export class Voices {
  private voices: Voice[] = []
  private sustain = false

  get pedalDown(): boolean {
    return this.sustain
  }

  get all(): readonly Voice[] {
    return this.voices
  }

  /** Verarbeitet eine Nachricht. Liefert bei einem Anschlag den neuen Ton zurück. */
  handle(message: MidiMessage, time: number): Voice | null {
    switch (message.type) {
      case 'noteOn': {
        for (const v of this.voices) {
          if (v.note !== message.note) continue
          v.released ??= time
          v.ended ??= time
        }
        const voice: Voice = {
          note: message.note,
          velocity: message.velocity,
          start: time,
          released: null,
          ended: null,
          level: 0.25 + 0.75 * message.velocity,
        }
        this.voices.push(voice)
        return voice
      }
      case 'noteOff':
        for (const v of this.voices) {
          if (v.note !== message.note || v.released !== null) continue
          v.released = time
          if (!this.sustain) v.ended = time
        }
        return null
      case 'sustain':
        this.sustain = message.down
        if (!message.down) {
          for (const v of this.voices) if (v.released !== null) v.ended ??= time
        }
        return null
      case 'allOff':
        this.sustain = false
        for (const v of this.voices) {
          v.released ??= time
          v.ended ??= time
        }
        return null
    }
  }

  update(time: number, dt: number): void {
    for (const v of this.voices) {
      v.level *= Math.exp(-dt / (v.ended === null ? decaySeconds(v.note) : DAMPED_DECAY))
      if (v.level < SILENT && v.released !== null) v.ended ??= time
    }
    this.voices = this.voices.filter((v) => v.ended === null || v.level >= SILENT)
  }
}
