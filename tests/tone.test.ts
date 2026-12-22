import { expect, test } from 'vitest'
import { renderTone } from '../src/tone'

const RATE = 44100

/** Stärke einer Frequenz im Signal */
function strength(data: Float32Array, frequency: number): number {
  let re = 0
  let im = 0
  const n = Math.min(data.length, RATE / 2)
  for (let i = 0; i < n; i++) {
    re += data[i]! * Math.cos((2 * Math.PI * frequency * i) / RATE)
    im += data[i]! * Math.sin((2 * Math.PI * frequency * i) / RATE)
  }
  return Math.hypot(re, im) / n
}

test.each([21, 45, 60, 69, 96, 108])('Ton %i ist sauber ausgesteuert und klingt aus', (note) => {
  const data = renderTone(note, RATE)
  const peak = data.reduce((max, x) => Math.max(max, Math.abs(x)), 0)
  expect(peak).toBeCloseTo(0.9)
  expect(Math.abs(data[0]!)).toBeLessThan(0.001)
  expect(Math.abs(data.at(-1)!)).toBeLessThan(0.001)
})

test('Ton 69 ist der Kammerton A', () => {
  const data = renderTone(69, RATE)
  expect(strength(data, 440)).toBeGreaterThan(5 * strength(data, 415.3))
  expect(strength(data, 440)).toBeGreaterThan(5 * strength(data, 466.2))
})
