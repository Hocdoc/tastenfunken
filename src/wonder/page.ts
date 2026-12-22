import { fold } from '../game/run'
import type { Mount } from '../page'
import { $, animate, chosenPalette, option, Shell } from '../game/shell'
import { LEVELS, type WonderLevel } from './chords'
import { Garden } from './garden'
import { GardenView } from './view'

export const mountWonder: Mount = (context) => {
  const palette = chosenPalette()
  const canvas = $<HTMLCanvasElement>('stage')
  const view = new GardenView(canvas, $('controls'), palette)

  let garden = halfGrown()
  let playing = false
  let help = true
  let fingers = true
  let notation = true

  const shell = new Shell(context, {
    palette,
    canvas,
    surface: view,
    levels: LEVELS.map((level) => ({ ...level, preview: () => previewOf(level) })),
    onInput(message) {
      // Im Menü bleibt der letzte Garten stehen.
      if (!playing) return
      if (message.type === 'noteOn') garden.press(message.note, message.velocity)
      else if (message.type === 'noteOff') garden.release(message.note)
      else if (message.type === 'allOff') garden.releaseAll()
    },
    onStart(level) {
      garden = new Garden(level, {
        bloomed(seed) {
          view.bloomed(garden, seed)
          // Der Garten antwortet mit dem Akkord, eine Oktave höher und aufgefächert.
          const [root, third, fifth] = seed.chord.notes
          ;[root, third, fifth, root + 12].forEach((note, i) => shell.accompany(note + 12, 0.3, 0.9, 0.16 + i * 0.1))
        },
        wrong: () => view.wrong(),
      })
      playing = true
    },
    onQuit: () => (playing = false),
  })

  /** Halb erblühter Garten fürs Menü, als Vorgeschmack */
  function halfGrown(): Garden {
    const sample = new Garden(LEVELS[2]!)
    sample.seeds.forEach((seed, i) => {
      if (i % 2) return
      seed.state = 'bloomed'
      seed.settledAt = -10
      seed.power = 0.3 + ((i * 7) % 10) / 15
    })
    return sample
  }

  /** Die ersten Akkorde des Levels als gestapelte Punkte */
  function previewOf({ chords, size }: WonderLevel): { note: number; at: number }[] {
    return chords.slice(0, 5).flatMap((chord, at) => chord.notes.slice(0, size).map((note) => ({ note, at })))
  }

  option('help', 'tastenfunken.help', (on) => (help = on))
  option('fingers', 'tastenfunken.fingers', (on) => (fingers = on))
  option('notation', 'tastenfunken.notation', (on) => (notation = on))

  animate(context.signal, (time, dt) => {
    garden.advance(playing ? dt : 0)
    shell.update(time, dt)
    const total = garden.seeds.length
    shell.score(`${garden.bloomed} von ${total} erblüht`, garden.series > 1 ? `${garden.series} in Serie` : '')
    const pressed = new Set(shell.voices.all.filter((v) => v.released === null).map((v) => fold(v.note)))
    view.draw({ garden, pressed, help, fingers, notation, playing, time, dt })

    if (playing && garden.finished) {
      playing = false
      shell.finish({
        points: garden.points,
        stars: garden.stars,
        title: ['Der Garten schläft noch', 'Die ersten Blüten sind da', 'Fast alles blüht', 'Der ganze Garten blüht'][garden.stars]!,
        text: `${garden.bloomed} von ${total} erblüht, längste Serie ${garden.bestSeries}, ${garden.points} Punkte`,
      })
    }
  })
}
