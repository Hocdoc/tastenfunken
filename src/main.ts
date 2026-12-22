import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import { PALETTES } from './color'
import { createDemo } from './demo'
import { setIcon, setLabel } from './icon'
import { parseMidi, type MidiMessage } from './midi-message'
import { listenToComputerKeyboard, listenToPointer } from './play-input'
import { Player, type TimedMessage } from './player'
import { Recorder } from './recording'
import { formatDuration, RecordingsDialog } from './recordings-dialog'
import { Stage } from './stage'
import { Synth } from './synth'
import { VISUALS } from './visuals'
import type { Visual } from './visuals/visual'
import { Voices } from './voices'
import { keepAwake } from './wake-lock'
import { WebMidi, type MidiStatus } from './web-midi'

const VISUAL_KEY = 'tastenfunken.visual'
const PALETTE_KEY = 'tastenfunken.palette'
const HIDE_CONTROLS_AFTER = 3500

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('stage')
const controls = $('controls')
const picker = $('picker')
const palettes = $('palettes')
const colorsButton = $<HTMLButtonElement>('colors')
const welcome = $('welcome')
const welcomeText = $('welcome-text')
const connectButton = $<HTMLButtonElement>('connect')
const connectAgainButton = $<HTMLButtonElement>('connect-again')
const status = $('status')
const demoButton = $<HTMLButtonElement>('demo')
const stopButton = $<HTMLButtonElement>('stop')
const recordButton = $<HTMLButtonElement>('record')
const recordTime = $('record-time')
const fullscreenButton = $<HTMLButtonElement>('fullscreen')

const now = () => performance.now() / 1000
const voices = new Voices()
const stage = new Stage(canvas, controls)
const synth = new Synth()
let visual: Visual
/** Läuft gerade eine Demo oder Aufnahme? */
let player: Player | null = null
let recorder: Recorder | null = null
let recordingSince = 0

function play(message: MidiMessage, time: number, audible: boolean): void {
  const voice = voices.handle(message, time)
  if (!voice) return
  visual.noteOn?.(voice, stage.scene)
  if (audible) synth.play(voice, now())
}

/** Eigenes Spiel. Es hat Vorrang vor Demo und Wiedergabe und landet in der Aufnahme. */
function playLive(message: MidiMessage, time: number, audible: boolean): void {
  if (message.type === 'noteOn') {
    stopPlayback()
    showWelcome(false)
  }
  recorder?.add(message, time)
  play(message, time, audible)
}

/** Ist der Willkommenstext weg, wandert der Weg zur Verbindung in die Bedienleiste. */
function showWelcome(visible: boolean): void {
  welcome.hidden = !visible
  const connected = midi.status.state === 'connected'
  status.hidden = !connected
  connectAgainButton.hidden = visible || connected
}

// Visualisierung wählen

function selectVisual(id: string | null): void {
  const definition = VISUALS.find((v) => v.id === id) ?? VISUALS[0]!
  visual = definition.create()
  picker.querySelector<HTMLInputElement>(`[value="${definition.id}"]`)!.checked = true
}

function addOption(container: HTMLElement, group: string, id: string, ...content: (string | Node)[]): void {
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'radio'
  input.name = group
  input.value = id
  label.append(input, ...content)
  container.append(label)
}

function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ohne Speicher gilt die Auswahl nur bis zum Neuladen.
  }
}

function recall(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

for (const { id, name } of VISUALS) addOption(picker, 'visual', id, name)
picker.addEventListener('change', (event) => {
  const { value } = event.target as HTMLInputElement
  selectVisual(value)
  remember(VISUAL_KEY, value)
})
addEventListener('keydown', (event) => {
  const chosen = /^Digit[1-9]$/.test(event.code) ? VISUALS[Number(event.code.slice(5)) - 1] : undefined
  if (!chosen || document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return
  picker.querySelector<HTMLInputElement>(`[value="${chosen.id}"]`)!.click()
})

selectVisual(recall(VISUAL_KEY))

// Farben wählen

function selectPalette(id: string | null): void {
  const palette = PALETTES.find((p) => p.id === id) ?? PALETTES[0]!
  stage.scene.palette = palette
  colorsButton.querySelector<HTMLElement>('.swatch')!.style.background = palette.css
  palettes.querySelector<HTMLInputElement>(`[value="${palette.id}"]`)!.checked = true
}

for (const { id, name, css } of PALETTES) {
  const swatch = document.createElement('span')
  swatch.className = 'swatch'
  swatch.style.background = css
  addOption(palettes, 'palette', id, swatch, name)
}
palettes.addEventListener('change', (event) => {
  const { value } = event.target as HTMLInputElement
  selectPalette(value)
  remember(PALETTE_KEY, value)
})
// Das Menü klappt direkt unter seinem Knopf auf.
palettes.addEventListener('beforetoggle', () => {
  const button = colorsButton.getBoundingClientRect()
  palettes.style.setProperty('--below-button', `${button.bottom + 8}px`)
  palettes.style.right = `${Math.max(12, innerWidth - button.right - 60)}px`
})
selectPalette(recall(PALETTE_KEY))

// Verbindung zum Klavier

const WELCOME_TEXT: Record<Exclude<MidiStatus['state'], 'connected'>, string> = {
  idle: 'Schließ dein Klavier per USB an, schalte es ein und spiel los.',
  searching: 'Noch kein Klavier gefunden. Schalte es ein und steck das USB-Kabel an, dann verbindet es sich von selbst.',
  denied: 'Der Browser darf nicht auf MIDI-Geräte zugreifen. Erlaube den Zugriff in den Website-Einstellungen neben der Adresse und lade die Seite neu.',
  unsupported: 'Dieser Browser kann keine Klaviere verbinden. Öffne die Seite mit Chrome oder Edge am Computer oder mit Chrome auf Android.',
}

function showStatus(state: MidiStatus): void {
  const connected = state.state === 'connected'
  status.textContent = connected ? state.names.join(', ') : ''
  keepAwake(connected)
  connectButton.hidden = state.state !== 'idle'
  if (connected) {
    showWelcome(false)
  } else {
    // Beim Ausstecken kommt kein Note-Off mehr, die Töne blieben sonst hängen.
    if (!player) playLive({ type: 'allOff' }, now(), false)
    welcomeText.textContent = WELCOME_TEXT[state.state]
    showWelcome(player === null && recorder === null)
  }
}

const midi = new WebMidi((data, time) => {
  const message = parseMidi(data)
  // Das Klavier klingt selbst, die App bleibt dabei stumm.
  if (message) playLive(message, time, false)
}, showStatus)
showStatus(midi.status)
void midi.reconnect()
connectButton.addEventListener('click', () => void midi.connect())
connectAgainButton.addEventListener('click', () => {
  stopPlayback()
  showWelcome(true)
  void midi.connect()
})

const playOnScreen = (message: MidiMessage) => playLive(message, now(), true)
listenToComputerKeyboard(playOnScreen)
listenToPointer(canvas, stage, playOnScreen)

// Demo und Wiedergabe

function startPlayback(events: readonly TimedMessage[]): void {
  play({ type: 'allOff' }, now(), false)
  synth.wake()
  player = new Player(events, (message, late) => play(message, now() - late, true))
  showWelcome(false)
  updateButtons()
}

function stopPlayback(): void {
  if (!player) return
  player = null
  play({ type: 'allOff' }, now(), false)
  updateButtons()
}

function updateButtons(): void {
  stopButton.hidden = !player
  demoButton.hidden = recordButton.hidden = player !== null
  document.body.classList.toggle('recording', recorder !== null)
  recordTime.hidden = recorder === null
  setIcon(recordButton, recorder ? 'stop' : 'record')
  setLabel(recordButton, recorder ? 'Aufnahme beenden' : 'Aufnehmen')
}

demoButton.addEventListener('click', () => {
  finishRecording()
  startPlayback(createDemo())
})
stopButton.addEventListener('click', () => {
  stopPlayback()
  showWelcome(midi.status.state !== 'connected')
})

// Aufnahme

const recordings = new RecordingsDialog(({ events }) => startPlayback(events))
$('show-recordings').addEventListener('click', () => {
  if (!finishRecording()) recordings.open()
})

recordButton.addEventListener('click', () => {
  if (recorder) {
    if (!finishRecording()) recordings.open('Es wurde kein Ton gespielt, deshalb ist nichts gespeichert.')
    return
  }
  recorder = new Recorder(voices.pedalDown)
  recordingSince = now()
  showWelcome(false)
  updateButtons()
})

/** Beendet eine laufende Aufnahme und speichert sie. Liefert false, wenn es nichts zu speichern gab. */
function finishRecording(): boolean {
  const result = recorder?.finish(now())
  recorder = null
  updateButtons()
  if (!result) return false
  const created = Date.now()
  recordings.add({ id: String(created), name: 'Aufnahme', created, ...result })
  return true
}

// Auch beim Schließen der Seite geht eine laufende Aufnahme nicht verloren.
addEventListener('pagehide', () => finishRecording())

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

$('show-imprint').addEventListener('click', () => $<HTMLDialogElement>('imprint').showModal())

// Bedienleiste ausblenden, solange gespielt und nichts bedient wird

let lastInteraction = performance.now()
for (const type of ['pointermove', 'pointerdown', 'focusin'] as const) {
  addEventListener(type, () => (lastInteraction = performance.now()))
}
addEventListener('keydown', (event) => {
  if (event.key === 'Tab') lastInteraction = performance.now()
})

function updateControls(): void {
  const idle = performance.now() - lastInteraction > HIDE_CONTROLS_AFTER
  const busy = welcome.hidden && voices.all.length > 0
  const focused = controls.querySelector(':focus-visible') !== null
  const choosing = palettes.matches(':popover-open')
  if (!idle || focused || choosing || !welcome.hidden) document.body.classList.remove('quiet')
  else if (busy) document.body.classList.add('quiet')
}

// Bildschleife. Der Browser hält sie an, wenn der Tab nicht sichtbar ist.

let last = now()
function frame(): void {
  const time = now()
  const dt = Math.min(0.1, time - last)
  last = time
  if (player && !player.advance(dt)) stopPlayback()
  synth.update(time)
  voices.update(time, dt)
  if (recorder) {
    const elapsed = formatDuration(time - recordingSince)
    if (recordTime.textContent !== elapsed) recordTime.textContent = elapsed
  }
  stage.draw(visual, voices.all, time, dt)
  updateControls()
  requestAnimationFrame(frame)
}
synth.prepare()
requestAnimationFrame(frame)
