import '@fontsource-variable/bricolage-grotesque'
import './style.css'
import { createDemo, Player } from './demo'
import { parseMidi, type MidiMessage } from './midi-message'
import { listenToComputerKeyboard, listenToPointer } from './play-input'
import { Stage } from './stage'
import { VISUALS } from './visuals'
import type { Visual } from './visuals/visual'
import { Voices } from './voices'
import { keepAwake } from './wake-lock'
import { WebMidi, type MidiStatus } from './web-midi'

const STORAGE_KEY = 'tastenfunken.visual'
const HIDE_CONTROLS_AFTER = 3500

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = $<HTMLCanvasElement>('stage')
const controls = $('controls')
const picker = $('picker')
const welcome = $('welcome')
const welcomeText = $('welcome-text')
const connectButton = $<HTMLButtonElement>('connect')
const connectAgainButton = $<HTMLButtonElement>('connect-again')
const status = $('status')
const demoButton = $<HTMLButtonElement>('demo')
const fullscreenButton = $<HTMLButtonElement>('fullscreen')

const now = () => performance.now() / 1000
const voices = new Voices()
const stage = new Stage(canvas, controls)
let visual: Visual
let demo: Player | null = null

function play(message: MidiMessage, time = now()): void {
  const voice = voices.handle(message, time)
  if (voice) visual.noteOn?.(voice, stage.scene)
}

/** Eigenes Spiel hat Vorrang vor der Demo. */
function playLive(message: MidiMessage, time?: number): void {
  if (message.type === 'noteOn') {
    stopDemo()
    showWelcome(false)
  }
  play(message, time)
}

/** Ist der Willkommenstext weg, wandert der Weg zur Verbindung in die Bedienleiste. */
function showWelcome(visible: boolean): void {
  welcome.hidden = !visible
  status.hidden = visible // steht dann schon im Willkommenstext
  connectAgainButton.hidden = visible || midi.status.state === 'connected'
}

// Visualisierung wählen

function selectVisual(id: string | null): void {
  const definition = VISUALS.find((v) => v.id === id) ?? VISUALS[0]!
  visual = definition.create()
  picker.querySelector<HTMLInputElement>(`[value="${definition.id}"]`)!.checked = true
}

for (const { id, name } of VISUALS) {
  const label = document.createElement('label')
  const input = document.createElement('input')
  input.type = 'radio'
  input.name = 'visual'
  input.value = id
  label.append(input, name)
  picker.append(label)
}
picker.addEventListener('change', (event) => {
  const { value } = event.target as HTMLInputElement
  selectVisual(value)
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Ohne Speicher gilt die Auswahl nur bis zum Neuladen.
  }
})
addEventListener('keydown', (event) => {
  const chosen = /^Digit[1-9]$/.test(event.code) ? VISUALS[Number(event.code.slice(5)) - 1] : undefined
  if (!chosen || event.ctrlKey || event.metaKey || event.altKey) return
  picker.querySelector<HTMLInputElement>(`[value="${chosen.id}"]`)!.click()
})

let stored: string | null = null
try {
  stored = localStorage.getItem(STORAGE_KEY)
} catch {
  // Speicher gesperrt, dann startet die erste Visualisierung.
}
selectVisual(stored)

// Verbindung zum Klavier

const WELCOME_TEXT: Record<Exclude<MidiStatus['state'], 'connected'>, string> = {
  idle: 'Schließ dein Klavier per USB an, schalte es ein und spiel los.',
  searching: 'Noch kein Klavier gefunden. Schalte es ein und steck das USB-Kabel an, dann verbindet es sich von selbst.',
  denied: 'Der Browser darf nicht auf MIDI-Geräte zugreifen. Erlaube den Zugriff in den Website-Einstellungen neben der Adresse und lade die Seite neu.',
  unsupported: 'Dieser Browser kann keine Klaviere verbinden. Öffne die Seite mit Chrome oder Edge am Computer oder mit Chrome auf Android.',
}

function showStatus(state: MidiStatus): void {
  const connected = state.state === 'connected'
  status.textContent = connected ? state.names.join(', ') : 'Kein Klavier verbunden'
  status.classList.toggle('connected', connected)
  keepAwake(connected)
  connectButton.hidden = state.state !== 'idle'
  if (connected) {
    showWelcome(false)
  } else {
    // Beim Ausstecken kommt kein Note-Off mehr, die Töne blieben sonst hängen.
    if (!demo) voices.handle({ type: 'allOff' }, now())
    welcomeText.textContent = WELCOME_TEXT[state.state]
    showWelcome(demo === null)
  }
}

const midi = new WebMidi((data, time) => {
  const message = parseMidi(data)
  if (message) playLive(message, time)
}, showStatus)
showStatus(midi.status)
void midi.reconnect()
connectButton.addEventListener('click', () => void midi.connect())
connectAgainButton.addEventListener('click', () => {
  stopDemo()
  showWelcome(true)
  void midi.connect()
})

listenToComputerKeyboard(playLive)
listenToPointer(canvas, stage, playLive)

// Demo

function stopDemo(): void {
  if (!demo) return
  demo = null
  play({ type: 'allOff' })
  demoButton.textContent = 'Demo ansehen'
}
demoButton.addEventListener('click', () => {
  if (demo) {
    stopDemo()
    showWelcome(midi.status.state !== 'connected')
    return
  }
  play({ type: 'allOff' })
  demo = new Player(createDemo(), play)
  demoButton.textContent = 'Demo beenden'
  showWelcome(false)
})

// Vollbild

fullscreenButton.hidden = !document.fullscreenEnabled
fullscreenButton.addEventListener('click', () => {
  void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
})
document.addEventListener('fullscreenchange', () => {
  fullscreenButton.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'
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
  if (!idle || focused || !welcome.hidden) document.body.classList.remove('quiet')
  else if (busy) document.body.classList.add('quiet')
}

// Bildschleife. Der Browser hält sie an, wenn der Tab nicht sichtbar ist.

let last = now()
function frame(): void {
  const time = now()
  const dt = Math.min(0.1, time - last)
  last = time
  if (demo && !demo.advance(dt)) stopDemo()
  voices.update(time, dt)
  stage.draw(visual, voices.all, time, dt)
  updateControls()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
