import { LEVELS, PLAYGROUND, type LevelInfo } from './levels'
import { fold, Run, type Listener } from './run'
import type { Mount } from '../page'
import { $, animate, chosenPalette, option, Shell } from './shell'
import { GameView } from './view'

export const mountHop: Mount = (context) => {
  const palette = chosenPalette()
  const canvas = $<HTMLCanvasElement>('stage')
  const view = new GameView(canvas, $('controls'), palette)
  const playground = () => new Run(PLAYGROUND, { landed: () => view.landed() })

  let run = playground()
  let playing = false
  let help = true
  let fingers = true

  const listener: Listener = {
    landed: () => view.landed(),
    caught: (coin, precise) => view.caught(coin, precise, run.series),
    missed: () => view.stumbled(),
    wrong: () => view.stumbled(),
    bass: ({ note }, seconds) => shell.accompany(note, 0.35, seconds * 0.95),
  }

  const shell = new Shell<LevelInfo & { preview(): { note: number; at: number }[] }>(context, {
    palette,
    canvas,
    surface: view,
    levels: LEVELS.map((level) => ({ ...level, preview: () => level.create().melody.slice(0, 11) })),
    onInput(message) {
      if (message.type === 'noteOn') run.press(message.note)
      else if (message.type === 'noteOff') run.release(message.note)
      else if (message.type === 'allOff' && run.jump.heldNote !== null) run.release(run.jump.heldNote)
    },
    onStart(level) {
      run = new Run(level.create(), listener)
      playing = true
    },
    onQuit: backToMenu,
  })

  /** Im Menü kann man weiter hüpfen, ohne dass etwas zählt. */
  function backToMenu(): void {
    run = playground()
    playing = false
  }

  option('help', 'tastenfunken.help', (on) => (help = on))
  option('fingers', 'tastenfunken.fingers', (on) => (fingers = on))
  option('notation', 'tastenfunken.notation', (on) => (view.notation = on))

  animate(context.signal, (time, dt) => {
    run.advance(dt)
    shell.update(time, dt)
    shell.score(`${run.points} Punkte`, run.series > 1 ? `${run.series} in Serie` : '')

    const voices = shell.voices.all
    const pressed = new Set(voices.filter((v) => v.released === null).map((v) => fold(v.note)))
    const sounding = new Array<number>(12).fill(0)
    for (const { note, level } of [...voices, ...shell.backing.all]) {
      sounding[note % 12] = Math.max(sounding[note % 12]!, level)
    }
    view.draw({ run, pressed, sounding, help, fingers, time, dt })

    if (playing && run.finished) {
      shell.finish({
        points: run.points,
        stars: run.stars,
        title: ['Wärm dich noch auf', 'Guter Anfang', 'Gut gehüpft', 'Das klang wunderbar'][run.stars]!,
        text: `${run.caught} von ${run.total} Münzen, längste Serie ${run.bestSeries}, ${run.points} Punkte`,
      })
      backToMenu()
    }
  })
}
