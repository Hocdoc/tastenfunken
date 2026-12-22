import { expect, test } from 'vitest'
import { parseMidi } from '../src/midi-message'

test('liest Note-On und Note-Off', () => {
  expect(parseMidi([0x90, 60, 127])).toEqual({ type: 'noteOn', note: 60, velocity: 1 })
  expect(parseMidi([0x80, 60, 40])).toEqual({ type: 'noteOff', note: 60 })
})

test('behandelt Note-On mit Anschlagstärke 0 als Note-Off', () => {
  expect(parseMidi([0x90, 60, 0])).toEqual({ type: 'noteOff', note: 60 })
})

test('liest das Haltepedal, auch stufenlos', () => {
  expect(parseMidi([0xb0, 64, 63])).toEqual({ type: 'sustain', down: false })
  expect(parseMidi([0xb0, 64, 64])).toEqual({ type: 'sustain', down: true })
})

test('nimmt Kanal 1 und 2 an, ignoriert Pedalresonanz auf 3 und 4', () => {
  expect(parseMidi([0x91, 60, 80])).not.toBeNull()
  expect(parseMidi([0x92, 60, 80])).toBeNull()
  expect(parseMidi([0x93, 60, 80])).toBeNull()
})

test('ignoriert Systemnachrichten und Leeres', () => {
  expect(parseMidi([0xfe])).toBeNull()
  expect(parseMidi([0xf8])).toBeNull()
  expect(parseMidi([])).toBeNull()
})
