import { expect, test } from 'vitest'
import { Voices } from '../src/voices'

const on = (note: number) => ({ type: 'noteOn', note, velocity: 0.8 }) as const
const off = (note: number) => ({ type: 'noteOff', note }) as const

test('Loslassen ohne Pedal beendet den Ton', () => {
  const voices = new Voices()
  const voice = voices.handle(on(60), 1)!
  voices.handle(off(60), 2)
  expect(voice).toMatchObject({ released: 2, ended: 2 })
})

test('mit Pedal klingt der Ton weiter, bis das Pedal hochgeht', () => {
  const voices = new Voices()
  const voice = voices.handle(on(60), 1)!
  const held = voices.handle(on(64), 1)!
  voices.handle({ type: 'sustain', down: true }, 1.5)
  voices.handle(off(60), 2)
  expect(voice).toMatchObject({ released: 2, ended: null })
  voices.handle({ type: 'sustain', down: false }, 3)
  expect(voice.ended).toBe(3)
  expect(held.ended).toBeNull()
})

test('erneuter Anschlag ersetzt den alten Ton', () => {
  const voices = new Voices()
  const first = voices.handle(on(60), 1)!
  const second = voices.handle(on(60), 2)!
  expect(first.ended).toBe(2)
  expect(second.ended).toBeNull()
})

test('verklungene Töne verschwinden, gedrückte Tasten bleiben', () => {
  const voices = new Voices()
  voices.handle(on(60), 0)
  voices.handle(on(72), 0)
  voices.handle(off(60), 1)
  for (let t = 1; t < 60; t += 0.1) voices.update(t, 0.1)
  expect(voices.all.map((v) => v.note)).toEqual([72])
})
