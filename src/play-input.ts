import type { MidiMessage } from './midi-message'

/** Physische Tasten (unabhängig von QWERTZ/QWERTY), eine Oktave ab C4 und etwas mehr. */
const CODES = [
  'KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY',
  'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon',
]

/** Etwas mit gezeichneten Tasten, das weiß, welche an einer Stelle liegt. */
export interface KeySurface {
  keyAt(clientX: number, clientY: number): { note: number } | null
}

type Send = (message: MidiMessage) => void

/** Spielen ohne Klavier: mit der Computertastatur. */
export function listenToComputerKeyboard(send: Send, signal: AbortSignal): void {
  const down = new Map<string, number>()
  addEventListener('keydown', (event) => {
    // In einem offenen Fenster wird getippt, nicht gespielt.
    if (document.querySelector('dialog[open]')) return
    const index = CODES.indexOf(event.code)
    if (index < 0 || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (down.has(event.code)) return
    const note = 60 + index
    down.set(event.code, note)
    send({ type: 'noteOn', note, velocity: event.shiftKey ? 1 : 0.65 })
  }, { signal })
  const release = (code: string) => {
    const note = down.get(code)
    if (note === undefined) return
    down.delete(code)
    send({ type: 'noteOff', note })
  }
  addEventListener('keyup', (event) => release(event.code), { signal })
  addEventListener('blur', () => [...down.keys()].forEach(release), { signal })
}

/** Spielen ohne Klavier: mit Maus oder Finger auf der gezeichneten Klaviatur. */
export function listenToPointer(canvas: HTMLCanvasElement, surface: KeySurface, send: Send): void {
  const down = new Map<number, number | null>()
  const move = (event: PointerEvent) => {
    const before = down.get(event.pointerId)
    const note = surface.keyAt(event.clientX, event.clientY)?.note ?? null
    if (note === before) return
    if (before != null) send({ type: 'noteOff', note: before })
    if (note !== null) send({ type: 'noteOn', note, velocity: 0.65 })
    down.set(event.pointerId, note)
  }
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId)
    move(event)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (down.has(event.pointerId)) move(event)
  })
  const up = (event: PointerEvent) => {
    const note = down.get(event.pointerId)
    down.delete(event.pointerId)
    if (note != null) send({ type: 'noteOff', note })
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
}
