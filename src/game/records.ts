import { recall, remember } from '../storage'

export interface Best {
  points: number
  stars: number
}

const KEY = 'tastenfunken.hops'

export function loadRecords(): Record<string, Best> {
  try {
    const stored: unknown = JSON.parse(recall(KEY) ?? '{}')
    if (typeof stored !== 'object' || stored === null) return {}
    return Object.fromEntries(
      Object.entries(stored).filter(([, best]) => Number.isFinite(best?.points) && Number.isFinite(best?.stars)),
    )
  } catch {
    return {}
  }
}

/** Merkt sich die besten Punkte und die meisten Sterne. Liefert true bei einem neuen Punkterekord. */
export function saveRecord(level: string, { points, stars }: Best): boolean {
  const records = loadRecords()
  const before = records[level] ?? { points: 0, stars: 0 }
  records[level] = { points: Math.max(points, before.points), stars: Math.max(stars, before.stars) }
  remember(KEY, JSON.stringify(records))
  return points > before.points
}
