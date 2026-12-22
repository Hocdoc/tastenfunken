import { Aurora } from './aurora'
import { Fifths } from './fifths'
import { Fireworks } from './fireworks'
import { Galaxy } from './galaxy'
import { Horizon } from './horizon'
import { Kaleidoscope } from './kaleidoscope'
import { Lanterns } from './lanterns'
import { Names } from './names'
import { Nebula } from './nebula'
import { Plasma } from './plasma'
import { Ribbons } from './ribbons'
import { Silk } from './silk'
import { Sparks } from './sparks'
import { Strings } from './strings'
import { Vines } from './vines'
import type { VisualDefinition } from './visual'

/** Neue Visualisierungen hier eintragen, dann erscheinen sie in der Auswahl. Die erste ist voreingestellt. */
export const VISUALS: readonly VisualDefinition[] = [
  { id: 'notenband', name: 'Notenband', create: () => new Ribbons() },
  { id: 'horizont', name: 'Horizont', create: () => new Horizon() },
  { id: 'seide', name: 'Seide', create: () => new Silk() },
  { id: 'feuerwerk', name: 'Feuerwerk', create: () => new Fireworks() },
  { id: 'kaleidoskop', name: 'Kaleidoskop', create: () => new Kaleidoscope() },
  { id: 'laternen', name: 'Laternen', create: () => new Lanterns() },
  { id: 'plasma', name: 'Plasma', create: () => new Plasma() },
  { id: 'galaxie', name: 'Galaxie', create: () => new Galaxy() },
  { id: 'ranken', name: 'Ranken', create: () => new Vines() },
  { id: 'nebel', name: 'Nebel', create: () => new Nebula() },
  { id: 'funken', name: 'Funken', create: () => new Sparks() },
  { id: 'saiten', name: 'Saiten', create: () => new Strings() },
  { id: 'quintenkreis', name: 'Quintenkreis', create: () => new Fifths() },
  { id: 'nordlicht', name: 'Nordlicht', create: () => new Aurora() },
  { id: 'notenname', name: 'Notenname', create: () => new Names() },
]
