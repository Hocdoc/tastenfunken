import { expect, test } from 'vitest'
import { Jump, RISE } from '../src/game/jump'
import { HIGHEST, LEVELS, LOWEST } from '../src/game/levels'
import { engrave, isSharp, staffStep } from '../src/game/notation'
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
  expect(seconds).toBeGreaterThan(15)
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

test('Noten stehen auf der richtigen Linie', () => {
  // C4 unter dem System, E4 unterste Linie, H4 Mittellinie, E5 oberster Zwischenraum
  expect([60, 64, 71, 76].map(staffStep)).toEqual([0, 2, 6, 9])
  expect(staffStep(75)).toBe(staffStep(74))
  expect([74, 75, 68].map(isSharp)).toEqual([false, true, true])
})

test('Für Elise: Auftakt, Balken bis zum Taktstrich und Sechzehntelpausen', () => {
  const { groups, rests } = engrave(level('elise'))
  expect(groups.slice(0, 5).map((g) => g.length)).toEqual([2, 6, 1, 3, 1])
  expect(groups[2]![0]!.tone.value).toBe(0.5)
  expect(rests.length).toBeGreaterThan(0)
  expect(rests.every((r) => r.value === 0.25)).toBe(true)
})

test.each(LEVELS.map((l) => l.id))('%s: die Notenzeile enthält jeden Ton genau einmal', (id) => {
  const created = level(id)
  const signs = engrave(created).groups.flat()
  expect(signs.map((s) => s.tone)).toEqual(created.melody)
})

test('Takte von „Alle meine Entchen“ sind mit je vier Vierteln gefüllt', () => {
  const { melody, bars } = level('entchen')
  const edges = [0, ...bars, Infinity]
  for (let i = 0; i < edges.length - 1; i++) {
    const inside = melody.filter((t) => t.at >= edges[i]! - 1e-6 && t.at < edges[i + 1]! - 1e-6)
    expect(inside.reduce((sum, t) => sum + t.value, 0)).toBe(4)
  }
})

test('Takte der „Ode an die Freude“ sind mit je vier Vierteln gefüllt, auch in der Begleitung', () => {
  const { melody, bass, bars } = level('freude')
  const edges = [0, ...bars, Infinity]
  for (const voice of [melody, bass]) {
    for (let i = 0; i < edges.length - 1; i++) {
      const inside = voice.filter((t) => t.at >= edges[i]! - 1e-6 && t.at < edges[i + 1]! - 1e-6)
      expect(inside.reduce((sum, t) => sum + t.value, 0)).toBe(4)
    }
  }
})

test.each(['entchen', 'freude', 'elise'])('%s: der Fingersatz ist vollständig und greifbar', (id) => {
  const { melody } = level(id)
  melody.forEach(({ note, at, finger }, i) => {
    expect([1, 2, 3, 4, 5]).toContain(finger)
    const before = melody[i - 1]
    // Zwei verschiedene Töne ohne Pause dazwischen brauchen zwei Finger.
    if (before && before.note !== note && at - before.at - before.length < 0.01) expect(finger).not.toBe(before.finger)
  })
})

test.each(LEVELS.map((l) => l.id))('%s: das Ergebnis kommt gleich nach dem letzten Ton', (id) => {
  const run = new Run(level(id))
  simulate(run, perfect())
  expect(run.elapsed - run.mains.at(-1)!.settledAt).toBeLessThan(1.1)
})
