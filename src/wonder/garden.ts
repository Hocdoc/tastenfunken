import type { Chord, WonderLevel } from './chords'

/** Zeit bis zum ersten Samen und Ausklang nach dem letzten, in Sekunden */
const LEAD_IN = 1.2
const LEAD_OUT = 4.5
const SLOWEST = 16
const FASTEST = 6
/** So lange zählt ein kurz angetippter Ton noch mit. So gelingen Akkorde auch nacheinander oder mit der Maus. */
const LINGER = 1.5

export interface Seed {
  readonly chord: Chord
  /** Gefragte Töne, vom Grundton aufwärts */
  readonly tones: readonly number[]
  state: 'waiting' | 'falling' | 'bloomed' | 'asleep'
  /** Zurückgelegter Weg vom Himmel zum Boden, 0 bis 1 */
  fallen: number
  /** Laufzeit, zu der er aufging oder einschlief */
  settledAt: number
  /** Anschlagstärke, 0 bis 1. Sie bestimmt die Größe der Blüte. */
  power: number
}

interface Pressed {
  velocity: number
  releasedAt: number | null
  /** Seit dem letzten Wunder neu angeschlagen */
  fresh: boolean
}

export interface Listener {
  bloomed?(seed: Seed): void
  wrong?(): void
  asleep?(seed: Seed): void
}

/** Ein Durchgang: Samen schweben herab, der passende Akkord lässt sie aufblühen. Kennt weder Bild noch Ton. */
export class Garden {
  readonly seeds: Seed[]
  elapsed = 0
  points = 0
  series = 0
  bestSeries = 0
  private readonly listener: Listener
  private readonly pressed = new Map<number, Pressed>()
  private fallTime: number
  private clean = true

  constructor(level: WonderLevel, listener: Listener = {}) {
    this.listener = listener
    this.fallTime = 9 + level.size
    this.seeds = level.chords.map((chord) => ({
      chord,
      tones: chord.notes.slice(0, level.size),
      state: 'waiting',
      fallen: 0,
      settledAt: 0,
      power: 0,
    }))
  }

  /** Der Samen, der gerade fällt */
  get active(): Seed | undefined {
    return this.seeds.find((s) => s.state === 'falling')
  }

  get upcoming(): Seed | undefined {
    return this.seeds.find((s) => s.state === 'waiting')
  }

  get bloomed(): number {
    return this.seeds.filter((s) => s.state === 'bloomed').length
  }

  get finished(): boolean {
    const last = this.seeds.at(-1)!
    return (last.state === 'bloomed' || last.state === 'asleep') && this.elapsed - last.settledAt > LEAD_OUT
  }

  get stars(): number {
    const share = this.bloomed / this.seeds.length
    return share >= 0.95 ? 3 : share >= 0.75 ? 2 : share >= 0.5 ? 1 : 0
  }

  /** Töne des aktuellen Akkords, die schon erklingen, als Tonklassen */
  get found(): Set<number> {
    const { active } = this
    if (!active) return new Set()
    const wanted = new Set(active.tones.map((tone) => tone % 12))
    return new Set([...this.sounding()].filter((pc) => wanted.has(pc)))
  }

  press(note: number, velocity: number): void {
    this.pressed.set(note, { velocity, releasedAt: null, fresh: true })
    const { active } = this
    if (!active) return
    const wanted = new Set(active.tones.map((tone) => tone % 12))
    if (!wanted.has(note % 12)) {
      this.clean = false
      this.series = 0
      this.listener.wrong?.()
      return
    }
    this.check(active, wanted)
  }

  release(note: number): void {
    const key = this.pressed.get(note)
    if (!key) return
    key.releasedAt ??= this.elapsed
    // Ein losgelassener falscher Ton kann den Akkord freigeben.
    const { active } = this
    if (active) this.check(active, new Set(active.tones.map((tone) => tone % 12)))
  }

  releaseAll(): void {
    this.pressed.clear()
  }

  advance(dt: number): void {
    this.elapsed += dt
    for (const [note, { releasedAt }] of this.pressed) {
      if (releasedAt !== null && this.elapsed - releasedAt > LINGER) this.pressed.delete(note)
    }
    const { active } = this
    if (!active) {
      const next = this.upcoming
      if (next && this.elapsed >= LEAD_IN) next.state = 'falling'
      return
    }
    active.fallen += dt / this.fallTime
    if (active.fallen < 1) return
    active.fallen = 1
    this.settle(active, 'asleep')
    this.series = 0
    // Wer mehr Zeit braucht, bekommt sie.
    this.fallTime = Math.min(SLOWEST, this.fallTime + 1.5)
    this.listener.asleep?.(active)
  }

  /** Tonklassen, die gehalten werden oder nach einem neuen Anschlag noch nachklingen */
  private sounding(): Set<number> {
    const classes = new Set<number>()
    for (const [note, { releasedAt, fresh }] of this.pressed) if (releasedAt === null || fresh) classes.add(note % 12)
    return classes
  }

  private check(seed: Seed, wanted: ReadonlySet<number>): void {
    const sounding = this.sounding()
    for (const pc of wanted) if (!sounding.has(pc)) return
    // Gehaltene Töne des vorigen Akkords stören nicht, neu angeschlagene fremde schon.
    const fresh = [...this.pressed].filter(([, key]) => key.fresh)
    if (fresh.some(([note, { releasedAt }]) => releasedAt === null && !wanted.has(note % 12))) return
    const own = fresh.filter(([note]) => wanted.has(note % 12))
    if (own.length === 0) return

    seed.power = own.reduce((sum, [, { velocity }]) => sum + velocity, 0) / own.length
    this.settle(seed, 'bloomed')
    this.series++
    this.bestSeries = Math.max(this.bestSeries, this.series)
    this.points += 10 * seed.tones.length + (this.clean ? 5 : 0) + Math.min(this.series - 1, 10)
    if (this.series % 3 === 0) this.fallTime = Math.max(FASTEST, this.fallTime - 0.7)
    for (const key of this.pressed.values()) key.fresh = false
    this.clean = true
    this.listener.bloomed?.(seed)
  }

  private settle(seed: Seed, state: 'bloomed' | 'asleep'): void {
    seed.state = state
    seed.settledAt = this.elapsed
    const next = this.upcoming
    if (next) next.state = 'falling'
  }
}
