/** Merkt sich eine Einstellung. Ohne Speicher gilt sie nur bis zum Neuladen. */
export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Speicher voll oder gesperrt
  }
}

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Farbwelt, gemeinsam für Visualisierung und Spiel */
export const PALETTE_KEY = 'tastenfunken.palette'
