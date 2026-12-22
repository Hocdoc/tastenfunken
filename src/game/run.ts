import type { Finger } from './fingers'
import { Jump } from './jump'
import { HIGHEST, LOWEST, type Level, type Tone } from './levels'

/** So weit darf ein Anschlag neben dem richtigen Moment liegen, in Sekunden. */
const WINDOW = 0.3
const PRECISE = 0.09
/** Zeit bis zur ersten Münze */
export const LEAD_IN = 3
/** So lange nach der letzten Münze erscheint das Ergebnis. */
const LEAD_OUT = 1
const MIN_RATE = 0.6
/** Ab dieser Serie leuchtet die Welt voll. */
const FULL_GLOW = 20

export interface Coin {
  note: number
  finger: Finger | undefined
  time: number
  /** Kleine Münzen liegen hinter langen Tönen und belohnen das Halten. */
  small: boolean
  state: 'waiting' | 'caught' | 'missed'
  /** Echte Laufzeit, zu der die Münze gefangen oder verpasst wurde */
  settledAt: number
}

export interface Listener {
  caught?(coin: Coin, precise: boolean): void
  missed?(coin: Coin): void
  wrong?(note: number): void
  landed?(): void
  bass?(tone: Tone, seconds: number): void
}

/** Holt jeden Ton in den Spielumfang, damit man in jeder Oktave spielen kann. */
export function fold(note: number): number {
  let folded = note
  while (folded < LOWEST) folded += 12
  while (folded > HIGHEST) folded -= 12
  return folded
}

/** Höhe eines Tons über dem Boden, in Halbtönen. Auch der tiefste Ton ist noch ein Hüpfer. */
export function heightOf(note: number): number {
  return note - LOWEST + 3
}

/** 0 tief, 1 mittel, 2 hoch */
export function zoneOf(note: number): number {
  return note < 65 ? 0 : note < 72 ? 1 : 2
}

/** Ein Lauf durch ein Level: Zeit, Münzen, Serie und Punkte. Kennt weder Bild noch Ton. */
export class Run {
  readonly level: Level
  readonly coins: Coin[]
  /** Die großen Münzen, eine je Ton der Melodie und in derselben Reihenfolge */
  readonly mains: Coin[]
  readonly jump = new Jump()
  /** Zeit im Lied. Läuft bei Schwierigkeiten langsamer als die echte. */
  time = -LEAD_IN
  /** Echte Laufzeit */
  elapsed = 0
  rate = 1
  points = 0
  series = 0
  bestSeries = 0
  caught = 0
  /** Leuchten der Welt, 0 bis 1, folgt der Serie weich */
  glow = 0
  private readonly listener: Listener
  private targetRate = 1
  private missesInRow = 0
  private hitsInRow = 0
  private nextBass = 0

  constructor(level: Level, listener: Listener = {}) {
    this.level = level
    this.listener = listener
    // Hinter dem letzten Ton liegt nichts mehr, damit das Ergebnis gleich kommt.
    this.coins = level.melody.flatMap((tone, i) => coinsFor(tone, i < level.melody.length - 1))
    this.mains = this.coins.filter((c) => !c.small)
  }

  get total(): number {
    return this.mains.length
  }

  get finished(): boolean {
    const last = this.mains.at(-1)!
    return last.state !== 'waiting' && this.elapsed - last.settledAt > LEAD_OUT
  }

  get stars(): number {
    const share = this.caught / this.total
    return share >= 0.95 ? 3 : share >= 0.75 ? 2 : share >= 0.5 ? 1 : 0
  }

  /** Die nächste Münze, die noch zu holen ist */
  get next(): Coin | undefined {
    return this.mains.find((c) => c.state === 'waiting')
  }

  matches(coin: Coin, note: number): boolean {
    if (this.level.exact) return coin.note % 12 === note % 12
    return zoneOf(coin.note) === zoneOf(fold(note))
  }

  press(played: number): void {
    const note = fold(played)
    let best: Coin | null = null
    let other = false
    for (const coin of this.coins) {
      if (coin.small || coin.state !== 'waiting') continue
      const distance = Math.abs(coin.time - this.time)
      if (distance > WINDOW) continue
      if (!this.matches(coin, note)) other = true
      else if (!best || distance < Math.abs(best.time - this.time)) best = coin
    }
    // Ein Treffer springt genau zur Münze, auch wenn in einer anderen Oktave gespielt wurde.
    const target = best?.note ?? note
    this.jump.press(played, heightOf(target))
    if (best) this.catch(best)
    else if (other) {
      this.breakSeries()
      this.listener.wrong?.(note)
    }
  }

  release(played: number): void {
    this.jump.release(played)
  }

  advance(dt: number): void {
    this.elapsed += dt
    this.rate += (this.targetRate - this.rate) * (1 - Math.exp(-dt * 2))
    this.time += dt * this.rate
    this.glow += (Math.min(1, this.series / FULL_GLOW) - this.glow) * (1 - Math.exp(-dt * 2.5))
    if (this.jump.advance(dt)) this.listener.landed?.()

    const { bass } = this.level
    while (this.nextBass < bass.length && bass[this.nextBass]!.at <= this.time) {
      const tone = bass[this.nextBass++]!
      this.listener.bass?.(tone, tone.length / this.rate)
    }

    for (const coin of this.coins) {
      if (coin.state !== 'waiting') continue
      if (coin.small) {
        if (coin.time > this.time) continue
        const held = this.jump.heldNote
        if (held !== null && this.matches(coin, held)) this.settle(coin, 'caught')
        else this.settle(coin, 'missed')
        if (coin.state === ('caught' as Coin['state'])) {
          this.points += 2
          this.listener.caught?.(coin, false)
        }
      } else if (this.time - coin.time > WINDOW) this.miss(coin)
    }
  }

  private catch(coin: Coin): void {
    const precise = Math.abs(coin.time - this.time) <= PRECISE
    this.settle(coin, 'caught')
    this.caught++
    this.series++
    this.bestSeries = Math.max(this.bestSeries, this.series)
    this.points += 10 + (precise ? 5 : 0) + Math.min(this.series - 1, 20)
    this.missesInRow = 0
    // Läuft es gut, wird das Tempo wieder normal und im freien Lauf auch schneller.
    if (++this.hitsInRow % 4 === 0) this.targetRate = Math.min(this.level.maxRate, this.targetRate + 0.1)
    this.listener.caught?.(coin, precise)
  }

  private miss(coin: Coin): void {
    this.settle(coin, 'missed')
    this.breakSeries()
    // Ab dem zweiten Fehler in Folge wartet das Lied ein wenig.
    if (++this.missesInRow >= 2) this.targetRate = Math.max(MIN_RATE, this.targetRate - 0.1)
    this.listener.missed?.(coin)
  }

  private breakSeries(): void {
    this.series = 0
    this.hitsInRow = 0
  }

  private settle(coin: Coin, state: 'caught' | 'missed'): void {
    coin.state = state
    coin.settledAt = this.elapsed
  }
}

const SMALL_EVERY = 0.3
const LONG_FROM = 1.1

function coinsFor({ note, at, length, finger }: Tone, trail: boolean): Coin[] {
  const coin = (time: number, small: boolean): Coin => ({ note, finger, time, small, state: 'waiting', settledAt: 0 })
  const coins = [coin(at, false)]
  if (trail && length >= LONG_FROM) {
    for (let t = at + SMALL_EVERY; t < at + Math.min(length, 2.4) - SMALL_EVERY; t += SMALL_EVERY) coins.push(coin(t, true))
  }
  return coins
}
