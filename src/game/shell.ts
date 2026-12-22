import '@fontsource-variable/bricolage-grotesque'
import '../style.css'
import './game.css'
import { PALETTES } from '../color'
import { setUpHeader } from '../header'
import { createIcon, setIcon, setLabel } from '../icon'
import { parseMidi, type MidiMessage } from '../midi-message'
import { Piano, type PianoStatus } from '../piano'
import { listenToComputerKeyboard, listenToPointer, type KeySurface } from '../play-input'
import { PALETTE_KEY, recall, remember } from '../storage'
import { Synth } from '../synth'
import { Voices } from '../voices'
import { keepAwake } from '../wake-lock'
import { HIGHEST, LOWEST } from './levels'
import { loadRecords, saveRecord } from './records'

const SVG = 'http://www.w3.org/2000/svg'

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

/** Die in der Visualisierung gewählte Farbwelt */
export const palette = PALETTES.find((p) => p.id === recall(PALETTE_KEY)) ?? PALETTES[0]!

export interface MenuLevel {
  id: string
  name: string
  hint: string
  /** Töne für das kleine Bild auf dem Knopf */
  preview(): { note: number; at: number }[]
}

export interface Outcome {
  points: number
  stars: number
  title: string
  text: string
}

interface Options<L extends MenuLevel> {
  canvas: HTMLCanvasElement
  surface: KeySurface
  levels: readonly L[]
  onInput(message: MidiMessage): void
  onStart(level: L): void
  /** Der Spieler bricht ab. */
  onQuit(): void
}

/** Alles, was die Spiele gemeinsam haben: Menü, Rekorde, Klavierverbindung, Eingabe, Klang und Vollbild. */
export class Shell<L extends MenuLevel> {
  /** Eigenes Spiel */
  readonly voices = new Voices()
  /** Töne, die das Spiel selbst beisteuert */
  readonly backing = new Voices()
  private backingEnds: { note: number; at: number }[] = []
  private readonly synth = new Synth()
  private readonly piano: Piano
  private readonly options: Options<L>
  private current: L | null = null

  constructor(options: Options<L>) {
    this.options = options
    const playOnScreen = (message: MidiMessage) => this.play(message, now(), true)
    listenToComputerKeyboard(playOnScreen)
    listenToPointer(options.canvas, options.surface, playOnScreen)

    this.piano = new Piano(
      (data, time) => {
        const message = parseMidi(data)
        // Das Klavier klingt selbst, die App spielt nur ihre eigenen Töne dazu.
        if (message) this.play(message, time, false)
      },
      (status) => this.showStatus(status),
    )
    this.showStatus(this.piano.status)
    void this.piano.reconnect()
    $('connect-game').addEventListener('click', () => void this.piano.connectUsb())
    $('connect-bluetooth').addEventListener('click', () => void this.piano.connectBluetooth())

    $('quit').addEventListener('click', () => this.quit())
    addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.quit()
    })
    $('again').addEventListener('click', () => this.last && this.start(this.last))
    setUpFullscreen()
    setUpHeader()
    this.showMenu()
    this.synth.prepare()
  }

  /** Einmal je Bild aufrufen. */
  update(time: number, dt: number): void {
    for (const { note, at } of this.backingEnds) if (at <= time) this.backing.handle({ type: 'noteOff', note }, at)
    this.backingEnds = this.backingEnds.filter(({ at }) => at > time)
    this.voices.update(time, dt)
    this.backing.update(time, dt)
    this.synth.update(time)
  }

  /** Spielt einen Ton des Spiels, auf Wunsch um `delay` Sekunden später. */
  accompany(note: number, velocity: number, seconds: number, delay = 0): void {
    const time = now()
    const voice = this.backing.handle({ type: 'noteOn', note, velocity }, time + delay)
    if (voice) this.synth.play(voice, time)
    this.backingEnds.push({ note, at: time + delay + seconds })
  }

  score(points: string, series: string): void {
    setText($('points'), points)
    setText($('series'), series)
  }

  /** Lauf zu Ende: Rekord speichern und Ergebnis zeigen. */
  finish({ points, stars, title, text }: Outcome): void {
    const level = this.current
    if (!level) return
    const isRecord = saveRecord(level.id, { points, stars }) && points > 0
    $('result-title').textContent = title
    $('result-text').textContent = `${level.name}: ${text}.${isRecord ? ' Neuer Rekord!' : ''}`
    $('result-stars').ariaLabel = `${stars} von 3 Sternen`
    $('result-stars').replaceChildren(...starsOf(stars))
    this.leave()
    showIntro(false)
    $('menu').scrollTop = 0
    $('again').focus({ preventScroll: true })
  }

  private last: L | null = null

  private start(level: L): void {
    this.current = this.last = level
    this.silence()
    // Der Klick erlaubt dem Browser, Ton auszugeben.
    this.synth.wake()
    $('menu').hidden = true
    $('quit').hidden = $('score').hidden = false
    document.body.classList.add('running')
    // Sonst löst die Leertaste einen versteckten Knopf aus.
    ;(document.activeElement as HTMLElement | null)?.blur()
    this.updateWakeLock()
    this.options.onStart(level)
  }

  private quit(): void {
    if (!this.current) return
    this.leave()
    showIntro(true)
    this.options.onQuit()
  }

  private leave(): void {
    this.current = null
    this.silence()
    this.showMenu()
    this.updateWakeLock()
  }

  private silence(): void {
    this.backing.handle({ type: 'allOff' }, now())
    this.backingEnds = []
  }

  private play(message: MidiMessage, time: number, audible: boolean): void {
    const voice = this.voices.handle(message, time)
    if (voice && audible) this.synth.play(voice, now())
    this.options.onInput(message)
  }

  private showStatus({ connected, names, help, offerUsb, offerBluetooth }: PianoStatus): void {
    $('status').textContent = names.join(', ')
    $('connection').hidden = connected
    $('connect-game').hidden = !offerUsb
    $('connect-bluetooth').hidden = !offerBluetooth
    $('midi-help').textContent = help
    // Beim Ausstecken kommt kein Note-Off mehr, die Töne blieben sonst hängen.
    if (!connected) this.play({ type: 'allOff' }, now(), false)
    keepAwake(connected || this.current !== null)
  }

  private updateWakeLock(): void {
    keepAwake(this.piano.status.connected || this.current !== null)
  }

  private showMenu(): void {
    const records = loadRecords()
    $('levels').replaceChildren(
      ...this.options.levels.map((level) => {
        const best = records[level.id]
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.level = level.id
        const play = document.createElement('span')
        play.className = 'play'
        play.append(createIcon('play'))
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
        button.append(play, name, hint, previewOf(level), stars)
        button.addEventListener('click', () => this.start(level))
        const item = document.createElement('li')
        item.append(button)
        return item
      }),
    )
    $('menu').hidden = false
    $('quit').hidden = $('score').hidden = true
    document.body.classList.remove('running')
  }
}

/** Verbindet ein Kästchen im Menü mit einer gespeicherten Einstellung, voreingestellt an. */
export function option(id: string, key: string, apply: (on: boolean) => void): void {
  const input = $<HTMLInputElement>(id)
  input.checked = recall(key) !== 'off'
  apply(input.checked)
  input.addEventListener('change', () => {
    apply(input.checked)
    remember(key, input.checked ? 'on' : 'off')
  })
}

/** Bildschleife. Im Hintergrund hält der Browser sie an, das Spiel pausiert dann. */
export function animate(draw: (time: number, dt: number) => void): void {
  let last = now()
  const frame = () => {
    const time = now()
    const dt = Math.min(0.05, time - last)
    last = time
    draw(time, dt)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

function now(): number {
  return performance.now() / 1000
}

function setText(element: HTMLElement, text: string): void {
  if (element.textContent !== text) element.textContent = text
}

function showIntro(visible: boolean): void {
  $('intro').hidden = !visible
  $('result').hidden = $('other-levels').hidden = visible
}

function starsOf(count: number): SVGSVGElement[] {
  return [1, 2, 3].map((n) => {
    const star = createIcon('star')
    star.classList.toggle('won', n <= count)
    return star
  })
}

function previewOf(level: MenuLevel): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.classList.add('preview')
  svg.setAttribute('viewBox', '0 0 120 44')
  svg.ariaHidden = 'true'
  const tones = level.preview()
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

function setUpFullscreen(): void {
  const button = $<HTMLButtonElement>('fullscreen')
  button.hidden = !document.fullscreenEnabled
  button.addEventListener('click', () => {
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
  })
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement !== null
    setIcon(button, full ? 'shrink' : 'expand')
    setLabel(button, full ? 'Vollbild beenden' : 'Vollbild')
  })
}
