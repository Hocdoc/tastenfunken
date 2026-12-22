import type { Palette } from '../color'
import type { KeyboardLayout } from '../keyboard-layout'
import type { Voice } from '../voices'

/** Die Fläche über der Klaviatur. */
export interface Scene {
  width: number
  /** Unterkante der Bedienleiste. Darüber kann Text verdeckt sein. */
  top: number
  /** Oberkante der Klaviatur */
  floor: number
  layout: KeyboardLayout
  /** Weniger Bewegung, weil das System es so vorgibt */
  calm: boolean
  /** Anteil der Partikel, 0 bis 1. Sinkt auf langsamen Geräten. */
  detail: number
}

export interface Frame extends Scene {
  ctx: CanvasRenderingContext2D
  /** Sekunden, gleiche Zeitbasis wie `Voice.start` */
  time: number
  dt: number
  voices: readonly Voice[]
}

export interface Visual {
  /** Färbt auch das Licht auf der Klaviatur. */
  readonly palette: Palette
  /** Wird bei jedem Anschlag aufgerufen, vor dem nächsten `draw`. */
  noteOn?(voice: Voice, scene: Scene): void
  draw(frame: Frame): void
}

export interface VisualDefinition {
  id: string
  name: string
  create(): Visual
}
