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

const WHITE_KEYS = 52
/** Versatz der schwarzen Tasten zur Fuge, in Breiten einer weißen Taste. Index: Tonklasse. */
const BLACK_OFFSET: Record<number, number> = { 1: -0.13, 3: 0.13, 6: -0.16, 8: 0, 10: 0.16 }

export function isBlack(note: number): boolean {
  return note % 12 in BLACK_OFFSET
}

export function createLayout(width: number, height: number): KeyboardLayout {
  const white = width / WHITE_KEYS
  const blackWidth = white * 0.58
  const keys: Key[] = []
  let index = 0
  for (let note = FIRST_NOTE; note <= LAST_NOTE; note++) {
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

/** Taste zu einer MIDI-Note. Noten außerhalb der 88 Tasten landen am nächsten Rand. */
export function keyFor(layout: KeyboardLayout, note: number): Key {
  const clamped = Math.min(LAST_NOTE, Math.max(FIRST_NOTE, note))
  return layout.keys[clamped - FIRST_NOTE]!
}

/** Taste an einer Position, gemessen ab der linken oberen Ecke der Klaviatur. */
export function keyAt(layout: KeyboardLayout, x: number, y: number): Key | null {
  if (x < 0 || x >= layout.width || y < 0 || y > layout.height) return null
  const hit = (key: Key) => x >= key.x && x < key.x + key.width
  const black = y < layout.blackHeight ? layout.keys.find((k) => k.black && hit(k)) : undefined
  return black ?? layout.keys.find((k) => !k.black && hit(k)) ?? null
}
