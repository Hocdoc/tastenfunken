/** Dauer des Aufstiegs in Sekunden. Für jede Höhe gleich, damit das Springen im Rhythmus bleibt. */
export const RISE = 0.12
const FALL = 0.34
/** So lange bleibt die Figur auch nach kurzem Antippen oben. */
const HANG = 0.1
const MAX_FLOAT = 3

/** Sprung der Figur. Höhen sind frei gewählte Einheiten über dem Boden. */
export class Jump {
  height = 0
  /** Aktuell gehaltene Taste oder null */
  heldNote: number | null = null
  /** Zuletzt gespielter Ton, solange die Figur in der Luft ist */
  note: number | null = null
  private phase: 'ground' | 'rise' | 'float' | 'fall' = 'ground'
  private age = 0
  private from = 0
  private to = 0

  get onGround(): boolean {
    return this.phase === 'ground'
  }

  /** Springt, auch mitten in der Luft, auf die Höhe des Tons. */
  press(note: number, height: number): void {
    this.heldNote = this.note = note
    this.from = this.height
    this.to = height
    this.enter('rise')
  }

  release(note: number): void {
    if (this.heldNote === note) this.heldNote = null
  }

  /** Liefert true in dem Moment, in dem die Figur landet. */
  advance(dt: number): boolean {
    if (this.phase === 'ground') return false
    this.age += dt
    if (this.phase === 'rise') {
      const t = Math.min(1, this.age / RISE)
      this.height = this.from + (this.to - this.from) * (1 - (1 - t) ** 3)
      if (t === 1) this.enter('float')
    } else if (this.phase === 'float') {
      const expired = this.age > MAX_FLOAT
      if (this.age >= HANG && (this.heldNote === null || expired)) {
        this.from = this.height
        this.enter('fall')
      }
    } else {
      const t = Math.min(1, this.age / FALL)
      this.height = this.from * (1 - t * t)
      if (t === 1) {
        this.enter('ground')
        this.height = 0
        this.note = null
        return true
      }
    }
    return false
  }

  private enter(phase: Jump['phase']): void {
    this.phase = phase
    this.age = 0
  }
}
