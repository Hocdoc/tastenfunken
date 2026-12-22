import { expect, test } from 'vitest'
import { ACCENT, PALETTES } from '../src/color'

const rgb = (css: string) => css.match(/[\d.]+/g)!.slice(0, 3).map(Number)
const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((c, i) => c - rgb(b)[i]!))

test('trifft die angegebenen Farben an den Enden des Verlaufs', () => {
  const palette = PALETTES.find((p) => p.id === 'abendrot')!
  expect(rgb(palette.color(36))).toEqual([0x7a, 0x4d, 0xff])
  expect(rgb(palette.color(96))).toEqual([0xff, 0xf0, 0xb0])
  // Außerhalb bleibt die Randfarbe, auch für Farbnummern neben den MIDI-Noten.
  expect(palette.color(-10)).toBe(palette.color(21))
  expect(palette.color(140)).toBe(palette.color(108))
})

test.each(PALETTES.filter((p) => p.id !== 'gold'))('$name zeigt in der Mittellage mehrere Farben', (palette) => {
  // Eine Oktave Abstand, wie zwischen Begleitung und Melodie, soll man deutlich sehen.
  for (let note = 45; note <= 76; note++) {
    expect(distance(palette.color(note), palette.color(note + 12))).toBeGreaterThan(35)
  }
})

test('Teilchen bleiben in der Nähe des Tons oder nehmen die Akzentfarbe', () => {
  for (let i = 0; i < 500; i++) {
    const note = PALETTES[0]!.vary(60)
    expect(note === ACCENT || Math.abs(note - 60) <= 15).toBe(true)
  }
})

test('auch Werte zwischen zwei Tönen ergeben eine gültige Farbe', () => {
  expect(PALETTES[0]!.color(60.4)).toBe(PALETTES[0]!.color(60))
})
