import { renderTone } from './tone'
import type { Voice } from './voices'

/** Fester Vorlauf. Er gleicht aus, dass Töne nur einmal je Bild ausgelöst werden. */
const LEAD = 0.02
const MAX_TONES = 40
const SAMPLE_RATE = 44100
/** Nur jeder dritte Ton wird berechnet, die Nachbarn entstehen durch leicht geändertes Tempo. */
const SAMPLE_STEP = 3
/** Ab dieser Note haben Klaviere keine Dämpfer mehr. */
const UNDAMPED_FROM = 89

interface Tone {
  source: AudioBufferSourceNode
  gain: GainNode
  damped: boolean
}

/** Einfacher Klavierklang für alles, was nicht aus dem echten Klavier kommt. */
export class Synth {
  private context: AudioContext | null = null
  private output!: AudioNode
  private readonly samples = new Map<number, AudioBuffer>()
  private readonly tones = new Map<Voice, Tone>()

  /** Berechnet alle Töne im Leerlauf vor, von der Mitte nach außen, damit beim Spielen nichts ruckelt. */
  prepare(): void {
    const notes: number[] = []
    for (let note = 21; note <= 108; note += SAMPLE_STEP) notes.push(note)
    notes.sort((a, b) => Math.abs(a - 60) - Math.abs(b - 60))
    // Safari kennt requestIdleCallback nicht.
    const whenIdle = window.requestIdleCallback ?? ((callback: () => void) => setTimeout(callback, 50))
    const next = () => {
      const note = notes.shift()
      if (note === undefined) return
      this.sample(note)
      whenIdle(next)
    }
    whenIdle(next)
  }

  /** Muss aus einer Nutzeraktion heraus aufgerufen werden, sonst bleibt der Browser stumm. */
  wake(): void {
    this.context ??= this.setUp()
    if (this.context.state !== 'running') void this.context.resume()
  }

  /** now: aktuelle Zeit auf der Uhr, nach der auch `voice.start` läuft */
  play(voice: Voice, now: number): void {
    this.wake()
    const context = this.context!
    // Solange der Browser den Ton sperrt, nichts anstauen.
    if (context.state !== 'running' && this.tones.size > 4) return
    if (this.tones.size >= MAX_TONES) this.damp(this.tones.keys().next().value!, now, now)

    const when = context.currentTime + Math.max(0, LEAD - (now - voice.start))
    const sampled = Math.round(voice.note / SAMPLE_STEP) * SAMPLE_STEP
    const source = new AudioBufferSourceNode(context, {
      buffer: this.sample(sampled),
      playbackRate: 2 ** ((voice.note - sampled) / 12),
    })
    // Leiser Anschlag klingt nicht nur leiser, sondern auch dunkler.
    const filter = new BiquadFilterNode(context, {
      type: 'lowpass',
      Q: 0.3,
      frequency: Math.min(18000, 500 + 440 * 2 ** ((voice.note - 69) / 12) * 2 + 9000 * voice.velocity ** 2),
    })
    const gain = new GainNode(context, { gain: 0.08 + 0.92 * voice.velocity ** 1.7 })
    const pan = new StereoPannerNode(context, { pan: Math.max(-0.4, Math.min(0.4, (voice.note - 64) / 110)) })
    source.connect(filter).connect(gain).connect(pan).connect(this.output)
    source.start(when)
    source.onended = () => {
      pan.disconnect()
      this.tones.delete(voice)
    }
    this.tones.set(voice, { source, gain, damped: false })
  }

  /** Dämpft Töne, deren Taste und Pedal losgelassen sind. Einmal je Bild aufrufen. */
  update(now: number): void {
    for (const [voice, tone] of this.tones) {
      if (voice.ended !== null && !tone.damped && voice.note < UNDAMPED_FROM) this.damp(voice, voice.ended, now)
    }
  }

  /** Dämpft alles, was noch klingt. */
  silence(now: number): void {
    for (const [voice, tone] of this.tones) if (!tone.damped) this.damp(voice, now, now)
  }

  private damp(voice: Voice, at: number, now: number): void {
    const tone = this.tones.get(voice)!
    const when = this.context!.currentTime + Math.max(0, LEAD - (now - at))
    const release = 0.05 + 0.08 * Math.max(0, (72 - voice.note) / 51)
    tone.gain.gain.setTargetAtTime(0, when, release)
    tone.source.stop(when + release * 8)
    tone.damped = true
  }

  private sample(note: number): AudioBuffer {
    let buffer = this.samples.get(note)
    if (!buffer) {
      const data = renderTone(note, SAMPLE_RATE)
      buffer = new AudioBuffer({ length: data.length, sampleRate: SAMPLE_RATE })
      buffer.copyToChannel(data, 0)
      this.samples.set(note, buffer)
    }
    return buffer
  }

  private setUp(): AudioContext {
    const context = new AudioContext({ latencyHint: 'interactive' })
    const master = new GainNode(context, { gain: 0.5 })
    const limiter = new DynamicsCompressorNode(context, { threshold: -14, ratio: 5, attack: 0.004, release: 0.2 })
    const room = new ConvolverNode(context, { buffer: roomImpulse(context.sampleRate) })
    master.connect(limiter)
    master.connect(room).connect(new GainNode(context, { gain: 0.35 })).connect(limiter)
    limiter.connect(context.destination)
    this.output = master
    return context
  }
}

/** Nachhall eines mittelgroßen Raums aus abklingendem Rauschen. */
function roomImpulse(sampleRate: number): AudioBuffer {
  const length = Math.floor(sampleRate * 1.6)
  const buffer = new AudioBuffer({ length, sampleRate, numberOfChannels: 2 })
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    let smooth = 0
    for (let i = 0; i < length; i++) {
      smooth += (Math.random() * 2 - 1 - smooth) * 0.35
      data[i] = smooth * Math.exp(-i / (sampleRate * 0.32)) * Math.min(1, i / (sampleRate * 0.012))
    }
  }
  return buffer
}
