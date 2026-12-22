/** Berechnet einen Klavierton als Summe gedämpfter Teilschwingungen. */
export function renderTone(note: number, sampleRate: number): Float32Array<ArrayBuffer> {
  const base = 440 * 2 ** ((note - 69) / 12)
  const register = (note - 21) / 87
  const decay = 5.5 * Math.exp(-2.6 * register)
  const length = Math.floor(sampleRate * Math.min(6, 0.3 + decay * 4))
  const out = new Float32Array(length)
  // Steife Saiten: Obertöne liegen etwas höher als die exakten Vielfachen.
  const stiffness = 0.0003 * Math.exp((note - 60) / 24)

  for (let k = 1; k <= 24; k++) {
    const frequency = k * base * Math.sqrt(1 + stiffness * k * k)
    if (frequency > Math.min(12000, sampleRate * 0.45)) break
    // Der Hammer trifft bei etwa einem Achtel der Saite, das schwächt jeden achten Oberton.
    const amplitude =
      ((0.15 + Math.abs(Math.sin((Math.PI * k) / 8.3))) / k ** 1.15) * Math.exp(-frequency / 4500)
    const partialDecay = decay / (1 + 0.18 * (k - 1))
    // Zwei minimal verstimmte Saiten: eine verklingt rasch, die andere trägt den Nachklang.
    addPartial(out, frequency * 1.0002, amplitude * 0.7, partialDecay * 0.45, sampleRate)
    addPartial(out, frequency * 0.9998, amplitude * 0.3, partialDecay * 1.6, sampleRate)
  }

  addHammer(out, sampleRate)

  const attack = sampleRate * (0.004 - 0.003 * register)
  const fade = sampleRate * 0.15
  let peak = 0
  for (let i = 0; i < length; i++) {
    out[i]! *= Math.min(1, i / attack, (length - i) / fade)
    peak = Math.max(peak, Math.abs(out[i]!))
  }
  for (let i = 0; i < length; i++) out[i]! *= 0.9 / peak
  return out
}

/** Gedämpfter Sinus per Rekursion. Kommt ohne Math.sin je Abtastwert aus. */
function addPartial(out: Float32Array, frequency: number, amplitude: number, decay: number, sampleRate: number): void {
  const omega = (2 * Math.PI * frequency) / sampleRate
  const damping = Math.exp(-1 / (decay * sampleRate))
  const a = 2 * damping * Math.cos(omega)
  const b = damping * damping
  let previous = 0
  let current = amplitude * damping * Math.sin(omega)
  for (let i = 1; i < out.length; i++) {
    out[i]! += current
    const next = a * current - b * previous
    previous = current
    current = next
  }
}

/** Kurzes dumpfes Klopfen des Hammers. */
function addHammer(out: Float32Array, sampleRate: number): void {
  let smooth = 0
  for (let i = 0; i < sampleRate * 0.05; i++) {
    smooth += ((Math.random() * 2 - 1) - smooth) * 0.12
    out[i]! += smooth * 0.5 * Math.exp(-i / (sampleRate * 0.009))
  }
}
