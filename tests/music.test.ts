import { expect, test } from 'vitest'
import { chordName } from '../src/chord'
import { createDemo, Player } from '../src/demo'
import { createLayout, keyAt, keyFor } from '../src/keyboard-layout'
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
