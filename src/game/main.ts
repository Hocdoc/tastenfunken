import '@fontsource-variable/bricolage-grotesque'
import '../style.css'
import './game.css'
import { PALETTES } from '../color'
import { createIcon, setIcon, setLabel } from '../icon'
import { parseMidi, type MidiMessage } from '../midi-message'
import { listenToComputerKeyboard, listenToPointer } from '../play-input'
import { PALETTE_KEY, recall, remember } from '../storage'
import { Synth } from '../synth'
import { Voices } from '../voices'
import { keepAwake } from '../wake-lock'
import { MIDI_HELP, WebMidi, type MidiStatus } from '../web-midi'
import { HIGHEST, LEVELS, LOWEST, PLAYGROUND, type LevelInfo } from './levels'
import { loadRecords, saveRecord } from './records'
import { fold, Run, type Listener } from './run'
import { GameView } from './view'

const HELP_KEY = 'tastenfunken.help'
const NOTATION_KEY = 'tastenfunken.notation'

const SVG = 'http://www.w3.org/2000/svg'
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('stage')
const menu = $('menu')
const levelList = $('levels')
const result = $('result')
const againButton = $<HTMLButtonElement>('again')
const quitButton = $<HTMLButtonElement>('quit')
const connectButton = $<HTMLButtonElement>('connect-game')
const fullscreenButton = $<HTMLButtonElement>('fullscreen')
const help = $<HTMLInputElement>('help')
const notation = $<HTMLInputElement>('notation')
const points = $('points')
const series = $('series')

const now = () => performance.now() / 1000
const palette = PALETTES.find((p) => p.id === recall(PALETTE_KEY)) ?? PALETTES[0]!
const view = new GameView(canvas, $('controls'), palette)
const synth = new Synth()
const voices = new Voices()
/** Begleitung, getrennt vom eigenen Spiel */
const bass = new Voices()
let bassEnds: { note: number; at: number }[] = []

let current: LevelInfo | null = null
let run = new Run(PLAYGROUND, { landed: () => view.landed() })

const listener: Listener = {
  landed: () => view.landed(),
  caught: (coin, precise) => view.caught(coin, precise, run.series),
  missed: () => view.stumbled(),
  wrong: () => view.stumbled(),
  bass({ note }, seconds) {
    const time = now()
    const voice = bass.handle({ type: 'noteOn', note, velocity: 0.35 }, time)
    if (voice) synth.play(voice, time)
    bassEnds.push({ note, at: time + seconds * 0.95 })
  },
}

// Eingabe

function play(message: MidiMessage, time: number, audible: boolean): void {
  const voice = voices.handle(message, time)
  if (voice && audible) synth.play(voice, now())
  if (message.type === 'noteOn') run.press(message.note)
  else if (message.type === 'noteOff') run.release(message.note)
  else if (message.type === 'allOff' && run.jump.heldNote !== null) run.release(run.jump.heldNote)
}

const playOnScreen = (message: MidiMessage) => play(message, now(), true)
listenToComputerKeyboard(playOnScreen)
listenToPointer(canvas, view, playOnScreen)

// Verbindung zum Klavier

function showStatus(status: MidiStatus): void {
  const connected = status.state === 'connected'
  $('status').textContent = connected ? status.names.join(', ') : ''
  $('connection').hidden = connected
  connectButton.hidden = status.state !== 'idle'
  $('midi-help').textContent = connected ? '' : MIDI_HELP[status.state]
  // Beim Ausstecken kommt kein Note-Off mehr, die Figur bliebe sonst in der Luft.
  if (!connected) play({ type: 'allOff' }, now(), false)
  updateWakeLock()
}

const midi = new WebMidi((data, time) => {
  const message = parseMidi(data)
  // Das Klavier klingt selbst, die App spielt nur die Begleitung.
  if (message) play(message, time, false)
}, showStatus)
showStatus(midi.status)
void midi.reconnect()
connectButton.addEventListener('click', () => void midi.connect())

function updateWakeLock(): void {
  keepAwake(current !== null || midi.status.state === 'connected')
}

// Menü und Ablauf

function starsOf(count: number): SVGSVGElement[] {
  return [1, 2, 3].map((n) => {
    const star = createIcon('star')
    star.classList.toggle('won', n <= count)
    return star
  })
}

/** Die ersten Münzen eines Levels als kleines Bild */
function previewOf(level: LevelInfo): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.classList.add('preview')
  svg.setAttribute('viewBox', '0 0 120 44')
  svg.ariaHidden = 'true'
  const tones = level.create().melody.slice(0, 11)
  const end = tones.at(-1)!.at
  for (const { note, at } of tones) {
    const dot = document.createElementNS(SVG, 'circle')
    dot.setAttribute('cx', String(5 + (at / end) * 110))
    dot.setAttribute('cy', String(39 - ((note - LOWEST) / (HIGHEST - LOWEST)) * 34))
    dot.setAttribute('r', '4')
    dot.setAttribute('fill', palette.color(note))
    svg.append(dot)
  }
  return svg
}

function showMenu(): void {
  const records = loadRecords()
  levelList.replaceChildren(
    ...LEVELS.map((level) => {
      const best = records[level.id]
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.level = level.id
      const name = document.createElement('strong')
      name.textContent = level.name
      const hint = document.createElement('span')
      hint.className = 'level-hint'
      hint.textContent = best ? `${level.hint}. Rekord: ${best.points} Punkte` : level.hint
      const stars = document.createElement('span')
      stars.className = 'stars'
      stars.role = 'img'
      stars.ariaLabel = `${best?.stars ?? 0} von 3 Sternen`
      stars.append(...starsOf(best?.stars ?? 0))
      const play = document.createElement('span')
      play.className = 'play'
      play.append(createIcon('play'))
      button.append(play, name, hint, previewOf(level), stars)
      button.addEventListener('click', () => start(level))
      const item = document.createElement('li')
      item.append(button)
      return item
    }),
  )
  menu.hidden = false
  document.body.classList.remove('running')
  quitButton.hidden = true
  $('score').hidden = true
}

function start(level: LevelInfo): void {
  current = level
  stopBass()
  // Der Klick erlaubt dem Browser, Ton auszugeben.
  synth.wake()
  run = new Run(level.create(), listener)
  menu.hidden = true
  document.body.classList.add('running')
  quitButton.hidden = false
  $('score').hidden = false
  // Sonst löst die Leertaste einen versteckten Knopf aus.
  ;(document.activeElement as HTMLElement | null)?.blur()
  updateWakeLock()
}

/** Zurück ins Menü. Dort kann man weiter hüpfen, ohne dass etwas zählt. */
function leave(): void {
  current = null
  stopBass()
  run = new Run(PLAYGROUND, { landed: () => view.landed() })
  showMenu()
  updateWakeLock()
}

function finish(level: LevelInfo): void {
  const { points: total, stars, caught, bestSeries, total: coins } = run
  const isRecord = saveRecord(level.id, { points: total, stars }) && total > 0
  const text = [`${caught} von ${coins} Münzen`, `längste Serie ${bestSeries}`, `${total} Punkte`].join(', ')
  $('result-title').textContent = ['Wärm dich noch auf', 'Guter Anfang', 'Gut gehüpft', 'Das klang wunderbar'][stars]!
  $('result-text').textContent = `${level.name}: ${text}.${isRecord ? ' Neuer Rekord!' : ''}`
  $('result-stars').ariaLabel = `${stars} von 3 Sternen`
  $('result-stars').replaceChildren(...starsOf(stars))
  againButton.onclick = () => start(level)
  leave()
  showIntro(false)
  againButton.focus({ preventScroll: true })
}

function showIntro(visible: boolean): void {
  $('intro').hidden = !visible
  result.hidden = $('other-levels').hidden = visible
}

function quit(): void {
  if (!current) return
  leave()
  showIntro(true)
}

function stopBass(): void {
  bass.handle({ type: 'allOff' }, now())
  bassEnds = []
}

quitButton.addEventListener('click', quit)
addEventListener('keydown', (event) => {
  if (event.key === 'Escape') quit()
})

help.checked = recall(HELP_KEY) !== 'off'
help.addEventListener('change', () => remember(HELP_KEY, help.checked ? 'on' : 'off'))
view.notation = notation.checked = recall(NOTATION_KEY) !== 'off'
notation.addEventListener('change', () => {
  view.notation = notation.checked
  remember(NOTATION_KEY, notation.checked ? 'on' : 'off')
})

// Vollbild

fullscreenButton.hidden = !document.fullscreenEnabled
fullscreenButton.addEventListener('click', () => {
  void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
})
document.addEventListener('fullscreenchange', () => {
  const full = document.fullscreenElement !== null
  setIcon(fullscreenButton, full ? 'shrink' : 'expand')
  setLabel(fullscreenButton, full ? 'Vollbild beenden' : 'Vollbild')
})

// Bildschleife. Im Hintergrund hält der Browser sie an, der Lauf pausiert dann.

function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text
}

let last = now()
function frame(): void {
  const time = now()
  const dt = Math.min(0.05, time - last)
  last = time
  run.advance(dt)
  for (const tone of bassEnds) if (tone.at <= time) bass.handle({ type: 'noteOff', note: tone.note }, tone.at)
  bassEnds = bassEnds.filter((tone) => tone.at > time)
  voices.update(time, dt)
  bass.update(time, dt)
  synth.update(time)
  setText(points, `${run.points} Punkte`)
  setText(series, run.series > 1 ? `${run.series} in Serie` : '')
  const pressed = new Set(voices.all.filter((v) => v.released === null).map((v) => fold(v.note)))
  const sounding = new Array<number>(12).fill(0)
  for (const { note, level } of [...voices.all, ...bass.all]) sounding[note % 12] = Math.max(sounding[note % 12]!, level)
  view.draw({ run, pressed, sounding, help: help.checked, time, dt })
  if (current && run.finished) finish(current)
  requestAnimationFrame(frame)
}
showMenu()
synth.prepare()
requestAnimationFrame(frame)
