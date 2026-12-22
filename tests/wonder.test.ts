import { expect, test } from 'vitest'
import { chordName } from '../src/chord'
import { HIGHEST, LOWEST } from '../src/game/levels'
import { CHORDS, LEVELS } from '../src/wonder/chords'
import { Garden } from '../src/wonder/garden'

const STEP = 1 / 60
const [single, , triads] = LEVELS as [(typeof LEVELS)[0], (typeof LEVELS)[0], (typeof LEVELS)[0]]

function wait(garden: Garden, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) garden.advance(STEP)
}

/** Garten, dessen erster Samen schon fällt */
function begun(level = triads): Garden {
  const garden = new Garden(level)
  wait(garden, 2)
  return garden
}

test.each(Object.values(CHORDS))('$name ist richtig benannt und liegt im Spielumfang', ({ name, notes }) => {
  expect(chordName(notes.map((n) => n % 12))).toBe(name)
  expect(notes.every((n) => n >= LOWEST && n <= HIGHEST)).toBe(true)
})

test.each(LEVELS)('$name: fehlerfreies Spiel lässt alles blühen', (level) => {
  const garden = begun(level)
  while (garden.active) {
    const { tones } = garden.active
    tones.forEach((n) => garden.press(n, 0.7))
    tones.forEach((n) => garden.release(n))
    wait(garden, 2)
  }
  wait(garden, 4)
  expect(garden.bloomed).toBe(level.chords.length)
  expect(garden.bestSeries).toBe(level.chords.length)
  expect(garden.stars).toBe(3)
  expect(garden.finished).toBe(true)
})

test('Akkorde zählen in jeder Oktave und Umkehrung', () => {
  const garden = begun()
  for (const note of [40, 48, 55]) garden.press(note, 0.5)
  expect(garden.bloomed).toBe(1)
})

test('Töne dürfen kurz nacheinander kommen, aber nicht beliebig langsam', () => {
  const quick = begun()
  for (const note of [60, 64, 67]) {
    quick.press(note, 0.5)
    quick.release(note)
    wait(quick, 0.5)
  }
  expect(quick.bloomed).toBe(1)

  const slow = begun()
  for (const note of [60, 64, 67]) {
    slow.press(note, 0.5)
    slow.release(note)
    wait(slow, 2)
  }
  expect(slow.bloomed).toBe(0)
})

test('ein falscher Ton blockiert, bis er losgelassen ist, und kostet die Serie', () => {
  let wrong = 0
  const garden = new Garden(triads, { wrong: () => wrong++ })
  wait(garden, 2)
  for (const note of [60, 64, 65, 67]) garden.press(note, 0.5)
  expect(garden.bloomed).toBe(0)
  garden.release(65)
  expect(garden.bloomed).toBe(1)
  expect(wrong).toBe(1)
  expect(garden.points).toBe(30)
})

test('liegen gebliebene Töne des vorigen Akkords stören nicht, lösen aber auch nichts aus', () => {
  const garden = new Garden({ ...triads, chords: [CHORDS.C, CHORDS.C, CHORDS.a] })
  wait(garden, 2)
  for (const note of [60, 64, 67]) garden.press(note, 0.5)
  wait(garden, 1)
  expect(garden.bloomed).toBe(1)
  garden.press(72, 0.5)
  expect(garden.bloomed).toBe(2)
  // a-Moll: C und E liegen noch, nur das A ist neu.
  garden.press(69, 0.5)
  expect(garden.bloomed).toBe(3)
})

test('festerer Anschlag ergibt mehr Kraft', () => {
  const [soft, loud] = [0.2, 0.9].map((velocity) => {
    const garden = begun(single)
    garden.press(60, velocity)
    return garden.seeds[0]!.power
  })
  expect(loud).toBeGreaterThan(soft!)
})

test('Nichtstun: alles schläft, das Spiel wird langsamer und endet trotzdem', () => {
  const garden = new Garden(single)
  wait(garden, 60)
  const early = garden.seeds.filter((s) => s.state === 'asleep').length
  expect(early).toBeLessThan(6)
  wait(garden, 160)
  expect(garden.finished).toBe(true)
  expect(garden.stars).toBe(0)
})
