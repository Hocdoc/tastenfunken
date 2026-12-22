export const FIRST_NOTE = 21 // A0
export const LAST_NOTE = 108 // C8

export interface Key {
  note: number
  black: boolean
  x: number
  width: number
  center: number
}

export interface KeyboardLayout {
  keys: readonly Key[]
  width: number
  height: number
  blackHeight: number
}

/** Versatz der schwarzen Tasten zur Fuge, in Breiten einer weißen Taste. Index: Tonklasse. */
const BLACK_OFFSET: Record<number, number> = { 1: -0.13, 3: 0.13, 6: -0.16, 8: 0, 10: 0.16 }

export function isBlack(note: number): boolean {
  return note % 12 in BLACK_OFFSET
}

/** Klaviatur von `first` bis `last`, beides weiße Tasten. Ohne Angabe alle 88 Tasten. */
export function createLayout(width: number, height: number, first = FIRST_NOTE, last = LAST_NOTE): KeyboardLayout {
  let whiteKeys = 0
  for (let note = first; note <= last; note++) if (!isBlack(note)) whiteKeys++
  const white = width / whiteKeys
  const blackWidth = white * 0.58
  const keys: Key[] = []
  let index = 0
  for (let note = first; note <= last; note++) {
    if (isBlack(note)) {
      const center = (index + BLACK_OFFSET[note % 12]!) * white
      keys.push({ note, black: true, x: center - blackWidth / 2, width: blackWidth, center })
    } else {
      keys.push({ note, black: false, x: index * white, width: white, center: (index + 0.5) * white })
      index++
    }
  }
  return { keys, width, height, blackHeight: height * 0.63 }
}

/** Taste zu einer MIDI-Note. Noten außerhalb der Klaviatur landen am nächsten Rand. */
export function keyFor(layout: KeyboardLayout, note: number): Key {
  const first = layout.keys[0]!.note
  return layout.keys[Math.min(layout.keys.length - 1, Math.max(0, note - first))]!
}

/** Taste an einer Position, gemessen ab der linken oberen Ecke der Klaviatur. */
export function keyAt(layout: KeyboardLayout, x: number, y: number): Key | null {
  if (x < 0 || x >= layout.width || y < 0 || y > layout.height) return null
  const hit = (key: Key) => x >= key.x && x < key.x + key.width
  const black = y < layout.blackHeight ? layout.keys.find((k) => k.black && hit(k)) : undefined
  return black ?? layout.keys.find((k) => !k.black && hit(k)) ?? null
}
