import { expect, test } from 'vitest'
import { decode, encode, Recorder } from '../src/recording'

const on = (note: number, velocity = 100 / 127) => ({ type: 'noteOn', note, velocity }) as const
const off = (note: number) => ({ type: 'noteOff', note }) as const

test('schneidet die Stille vor dem ersten und nach dem letzten Ton weg', () => {
  const recorder = new Recorder(false)
  recorder.add(on(60), 10)
  recorder.add(off(60), 11)
  const result = recorder.finish(99)!
  expect(result.seconds).toBe(1)
  expect(result.events.map((e) => e.at)).toEqual([0, 1, 1])
})

test('beendet noch gehaltene Töne mit der Aufnahme', () => {
  const recorder = new Recorder(false)
  recorder.add(on(60), 10)
  const result = recorder.finish(13)!
  expect(result.seconds).toBe(3)
  expect(result.events.at(-1)).toEqual({ at: 3, message: { type: 'allOff' } })
})

test('merkt sich ein schon vorher gedrücktes Pedal', () => {
  const recorder = new Recorder(false)
  recorder.add({ type: 'sustain', down: true }, 5)
  recorder.add(on(60), 10)
  expect(recorder.finish(11)!.events[0]).toEqual({ at: 0, message: { type: 'sustain', down: true } })
})

test('ohne Ton gibt es keine Aufnahme', () => {
  const recorder = new Recorder(true)
  recorder.add({ type: 'sustain', down: false }, 5)
  expect(recorder.finish(9)).toBeNull()
})

test('Speicherformat erhält alles auf die Millisekunde', () => {
  const events = [
    { at: 0, message: { type: 'sustain', down: true } as const },
    { at: 0.0334, message: on(21, 1 / 127) },
    { at: 0.0667, message: on(108, 1) },
    { at: 1.5004, message: off(21) },
    { at: 700.1234, message: { type: 'sustain', down: false } as const },
    { at: 700.2, message: { type: 'allOff' } as const },
  ]
  const restored = decode(JSON.parse(JSON.stringify(encode(events))))
  expect(restored.map((e) => e.message)).toEqual(events.map((e) => e.message))
  // Rundungsfehler dürfen sich über eine lange Aufnahme nicht aufsummieren.
  restored.forEach((e, i) => expect(Math.abs(e.at - events[i]!.at)).toBeLessThan(0.001))
})
