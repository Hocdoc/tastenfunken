import type { Piano } from './piano'
import type { Synth } from './synth'

/** Was beim Wechsel zwischen Visualisierung und Spielen bestehen bleibt */
export interface PageContext {
  piano: Piano
  synth: Synth
  /** Bricht ab, sobald die Seite verlassen wird. Daran hängt alles, was über ihr eigenes HTML hinausgeht. */
  signal: AbortSignal
}

/** Belebt das HTML einer Seite, das schon im Dokument steht. */
export type Mount = (context: PageContext) => void
