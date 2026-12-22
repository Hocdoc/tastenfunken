export type MidiStatus =
  | { state: 'unsupported' }
  | { state: 'idle' }
  | { state: 'denied' }
  | { state: 'searching' }
  | { state: 'connected'; names: string[] }

/** Was zu tun ist, solange kein Klavier verbunden ist */
export const MIDI_HELP: Record<Exclude<MidiStatus['state'], 'connected'>, string> = {
  idle: 'Schließ dein Klavier per USB an, schalte es ein und spiel los.',
  searching: 'Noch kein Klavier gefunden. Schalte es ein und steck das USB-Kabel an, dann verbindet es sich von selbst.',
  denied: 'Der Browser darf nicht auf MIDI-Geräte zugreifen. Erlaube den Zugriff in den Website-Einstellungen neben der Adresse und lade die Seite neu.',
  unsupported: 'Dieser Browser kann keine Klaviere verbinden. Öffne die Seite mit Chrome oder Edge am Computer oder mit Chrome auf Android.',
}

/** Hört auf alle angeschlossenen MIDI-Eingänge und erkennt Ein- und Ausstecken. */
export class WebMidi {
  status: MidiStatus = { state: 'requestMIDIAccess' in navigator ? 'idle' : 'unsupported' }
  private access: MIDIAccess | null = null

  constructor(
    private readonly onMessage: (data: Uint8Array, time: number) => void,
    private readonly onStatus: (status: MidiStatus) => void,
  ) {}

  /** Verbindet ohne Nachfrage, wenn die Berechtigung schon früher erteilt wurde. */
  async reconnect(): Promise<void> {
    if (this.status.state !== 'idle') return
    try {
      const permission = await navigator.permissions.query({ name: 'midi' as PermissionName })
      if (permission.state === 'granted') await this.connect()
    } catch {
      // Der Browser kennt die Abfrage nicht. Dann genügt der Knopf.
    }
  }

  async connect(): Promise<void> {
    if (this.status.state === 'unsupported') return
    if (!this.access) {
      try {
        this.access = await navigator.requestMIDIAccess()
      } catch {
        this.setStatus({ state: 'denied' })
        return
      }
      this.access.onstatechange = () => this.refresh()
    }
    this.refresh()
  }

  private refresh(): void {
    const inputs = [...this.access!.inputs.values()].filter(
      // „Midi Through“ ist unter Linux immer da und kein echtes Gerät.
      (input) => input.state === 'connected' && !/midi through/i.test(input.name ?? ''),
    )
    for (const input of inputs) {
      input.onmidimessage = (event) => {
        if (event.data) this.onMessage(event.data, event.timeStamp / 1000)
      }
    }
    this.setStatus(
      inputs.length
        ? { state: 'connected', names: inputs.map((i) => i.name || 'MIDI-Gerät') }
        : { state: 'searching' },
    )
  }

  private setStatus(status: MidiStatus): void {
    this.status = status
    this.onStatus(status)
  }
}
