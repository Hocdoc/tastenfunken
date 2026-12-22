export type MidiMessage =
  | { type: 'noteOn'; note: number; velocity: number }
  | { type: 'noteOff'; note: number }
  | { type: 'sustain'; down: boolean }
  | { type: 'allOff' }

/**
 * Das adsilent 2 sendet das Spiel auf Kanal 1 und die interne Wiedergabe auf Kanal 2.
 * Kanal 3 und 4 tragen Daten für die Pedalresonanz, also keine gespielten Töne.
 */
const IGNORED_CHANNELS = new Set([3, 4])

/** Übersetzt eine rohe MIDI-Nachricht. Liefert null für alles, was nicht dargestellt wird. */
export function parseMidi(data: ArrayLike<number>): MidiMessage | null {
  const status = data[0]
  if (status === undefined || status < 0x80 || status >= 0xf0) return null
  if (IGNORED_CHANNELS.has((status & 0x0f) + 1)) return null

  const a = data[1] ?? 0
  const b = data[2] ?? 0

  switch (status & 0xf0) {
    case 0x90:
      // Note-On mit Anschlagstärke 0 bedeutet laut Standard Note-Off.
      return b > 0 ? { type: 'noteOn', note: a, velocity: b / 127 } : { type: 'noteOff', note: a }
    case 0x80:
      return { type: 'noteOff', note: a }
    case 0xb0:
      if (a === 64) return { type: 'sustain', down: b >= 64 }
      if (a === 120 || a === 123) return { type: 'allOff' }
      return null
    default:
      return null
  }
}
