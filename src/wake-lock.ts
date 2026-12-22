let wanted = false
let lock: WakeLockSentinel | null = null

async function request(): Promise<void> {
  if (!wanted || document.visibilityState !== 'visible' || (lock && !lock.released)) return
  try {
    lock = await navigator.wakeLock?.request('screen')
  } catch {
    // Zum Beispiel im Energiesparmodus. Dann geht der Bildschirm eben aus.
  }
}

/** Hält den Bildschirm an, solange ein Klavier verbunden ist. */
export function keepAwake(on: boolean): void {
  wanted = on
  if (on) void request()
  else void lock?.release()
}

// Der Browser gibt die Sperre frei, wenn der Tab in den Hintergrund geht.
document.addEventListener('visibilitychange', () => void request())
