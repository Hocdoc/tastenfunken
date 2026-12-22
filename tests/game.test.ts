import { expect, test } from 'vitest'
import { Jump, RISE } from '../src/game/jump'
import { HIGHEST, LEVELS, LOWEST } from '../src/game/levels'
import { fold, Run } from '../src/game/run'

const STEP = 1 / 60
const level = (id: string) => LEVELS.find((l) => l.id === id)!.create()

/** Spielt ein Level bis zum Ende. `play` darf bei jedem Bild Tasten drücken. */
function simulate(run: Run, play: (run: Run) => void): number {
  let seconds = 0
  while (!run.finished && seconds < 300) {
    run.advance(STEP)
    play(run)
    seconds += STEP
  }
  return seconds
}

/** Trifft jeden Ton, hält ihn und spielt um `octave` Halbtöne versetzt. */
function perfect(octave = 0): (run: Run) => void {
  let held: number | null = null
  return (run) => {
    const coin = run.next
    if (!coin || run.time < coin.time) return
    if (held !== null) run.release(held)
    held = coin.note + octave
    run.press(held)
  }
}

test.each(LEVELS.map((l) => l.id))('%s: alle Münzen sind erreichbar, fehlerfreies Spiel gibt drei Sterne', (id) => {
  const run = new Run(level(id))
  const seconds = simulate(run, perfect())
  expect(run.caught).toBe(run.total)
  expect(run.bestSeries).toBe(run.total)
  expect(run.stars).toBe(3)
  expect(run.glow).toBeGreaterThan(0.9)
  // Auch die kleinen Münzen hinter langen Tönen bekommt, wer hält.
  expect(run.coins.filter((c) => c.state !== 'caught')).toEqual([])
  expect(seconds).toBeGreaterThan(20)
  expect(seconds).toBeLessThan(75)
})

test('Lieder klappen in jeder Oktave', () => {
  const run = new Run(level('entchen'))
  simulate(run, perfect(-24))
  expect(run.stars).toBe(3)
})

test('Nichtstun endet ohne Absturz, nur langsamer', () => {
  const run = new Run(level('entchen'))
  const idle = simulate(run, () => {})
  const perfectTime = simulate(new Run(level('entchen')), perfect())
  expect(run.caught).toBe(0)
  expect(run.stars).toBe(0)
  expect(idle).toBeGreaterThan(perfectTime * 1.2)
})

test('ein falscher Ton beendet die Serie, die Münze ist noch zu holen', () => {
  const run = new Run(level('entchen'))
  while (run.time < 0) run.advance(STEP)
  run.press(60)
  expect(run.series).toBe(1)
  while (run.time < run.next!.time) run.advance(STEP)
  run.press(69)
  expect(run.series).toBe(0)
  run.press(62)
  expect(run.series).toBe(1)
  expect(run.caught).toBe(2)
})

test('freies Hüpfen ohne Münze in der Nähe kostet nichts', () => {
  const run = new Run(level('entchen'))
  run.press(60)
  expect(run.jump.onGround).toBe(false)
  expect(run.points).toBe(0)
  expect(run.next!.state).toBe('waiting')
})

test('der Sprung dauert für jede Höhe gleich lang', () => {
  const airtime = (height: number) => {
    const jump = new Jump()
    jump.press(60, height)
    jump.release(60)
    let steps = 0
    while (!jump.advance(0.001)) steps++
    return steps
  }
  expect(airtime(2)).toBe(airtime(16))
})

test('gehaltene Taste schwebt, neuer Ton springt in der Luft weiter', () => {
  const jump = new Jump()
  jump.press(60, 4)
  for (let t = 0; t < 1; t += STEP) jump.advance(STEP)
  expect(jump.height).toBe(4)
  jump.press(67, 9)
  jump.release(60)
  for (let t = 0; t < RISE + STEP; t += STEP) jump.advance(STEP)
  expect(jump.height).toBe(9)
})

test('alle Töne der Level liegen im Spielumfang', () => {
  for (const info of LEVELS) {
    for (const { note } of info.create().melody) {
      expect(note).toBeGreaterThanOrEqual(LOWEST)
      expect(note).toBeLessThanOrEqual(HIGHEST)
    }
  }
  expect([21, 59, 60, 76, 77, 108].map(fold).every((n) => n >= LOWEST && n <= HIGHEST)).toBe(true)
})
