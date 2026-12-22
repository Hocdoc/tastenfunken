import { Aurora } from './aurora'
import { Fifths } from './fifths'
import { Ribbons } from './ribbons'
import { Sparks } from './sparks'
import { Strings } from './strings'
import type { VisualDefinition } from './visual'

/** Neue Visualisierungen hier eintragen, dann erscheinen sie in der Auswahl. */
export const VISUALS: readonly VisualDefinition[] = [
  { id: 'funken', name: 'Funken', create: () => new Sparks() },
  { id: 'notenband', name: 'Notenband', create: () => new Ribbons() },
  { id: 'saiten', name: 'Saiten', create: () => new Strings() },
  { id: 'quintenkreis', name: 'Quintenkreis', create: () => new Fifths() },
  { id: 'nordlicht', name: 'Nordlicht', create: () => new Aurora() },
]
