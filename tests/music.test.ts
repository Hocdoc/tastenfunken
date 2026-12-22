import { expect, test } from 'vitest'
import { chordName } from '../src/chord'
import { createDemo, voiceOf } from '../src/demo'
import { createLayout, keyAt, keyFor } from '../src/keyboard-layout'
import { Player } from '../src/player'
import { Voices } from '../src/voices'

test('Klaviatur hat 88 Tasten, davon 36 schwarze, und füllt die Breite', () => {
  const { keys } = createLayout(1040, 120)
  expect(keys).toHaveLength(88)
  expect(keys.filter((k) => k.black)).toHaveLength(36)
  const last = keys.at(-1)!
  expect(last.x + last.width).toBeCloseTo(1040)
})

test('findet jede Taste an ihrer eigenen Position', () => {
  const layout = createLayout(1040, 120)
  for (const key of layout.keys) {
    expect(keyAt(layout, key.center, key.black ? 10 : 110)?.note).toBe(key.note)
  }
  expect(keyAt(layout, 10, -1)).toBeNull()
  expect(keyFor(layout, 5).note).toBe(21)
})

test('benennt Akkorde, auch in Umkehrung', () => {
  expect(chordName([60, 64, 67])).toBe('C-Dur')
  expect(chordName([64, 67, 72])).toBe('C-Dur')
  expect(chordName([57, 60, 64])).toBe('a-Moll')
  expect(chordName([55, 59, 62, 65])).toBe('G7')
  expect(chordName([54, 57, 61])).toBe('f#-Moll')
  expect(chordName([60, 61, 62])).toBeNull()
  expect(chordName([60, 67])).toBeNull()
})

test('Demo läuft durch und lässt keinen Ton hängen', () => {
  const voices = new Voices()
  let time = 0
  const player = new Player(createDemo(), (m) => voices.handle(m, time))
  let running = true
  while (running && time < 300) {
    time += 0.05
    running = player.advance(0.05)
    voices.update(time, 0.05)
  }
  expect(running).toBe(false)
  expect(voices.all.filter((v) => v.ended === null)).toEqual([])
})

test('Demo ist „Für Elise“, beide Hände greifen richtig ineinander', () => {
  const right = voiceOf('right')
  const left = voiceOf('left')
  expect(right.slice(0, 9).map((n) => n.note)).toEqual([76, 75, 76, 75, 76, 71, 74, 72, 69])
  // Zwei Sechzehntel Auftakt, dann 30 Takte. Am Schluss klingen A4 und A2 gemeinsam.
  expect(right.at(-1)).toEqual({ note: 69, step: 2 + 29 * 6, length: 6 })
  expect(left.at(-3)).toEqual({ note: 45, step: 2 + 29 * 6, length: 1 })
  // Jeder Bassakkord steht am Taktanfang.
  for (const { step } of left.filter((n) => n.note < 48)) expect((step - 2) % 6).toBe(0)
})
