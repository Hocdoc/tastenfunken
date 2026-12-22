import { BluetoothMidi, type BluetoothStatus } from './bluetooth-midi'
import { WebMidi, type MidiStatus } from './web-midi'

export interface PianoStatus {
  connected: boolean
  names: string[]
  /** Was zu tun ist, solange nichts verbunden ist */
  help: string
  /** Welche Knöpfe zum Verbinden sinnvoll sind */
  offerUsb: boolean
  offerBluetooth: boolean
}

const USB_HELP: Record<Exclude<MidiStatus['state'], 'connected'>, string> = {
  idle: 'Schließ dein Klavier per USB an, schalte es ein und spiel los.',
  searching: 'Noch kein Klavier gefunden. Schalte es ein und steck das USB-Kabel an, dann verbindet es sich von selbst.',
  denied: 'Der Browser darf nicht auf MIDI-Geräte zugreifen. Erlaube den Zugriff in den Website-Einstellungen neben der Adresse und lade die Seite neu.',
  unsupported: 'Dieser Browser kann keine Klaviere verbinden. Öffne die Seite mit Chrome oder Edge am Computer oder mit Chrome auf Android.',
}

const BLUETOOTH_HELP: Partial<Record<BluetoothStatus['state'], string>> = {
  connecting: 'Verbindung über Bluetooth wird aufgebaut …',
  lost: 'Die Bluetooth-Verbindung ist unterbrochen und wird wiederhergestellt …',
  failed:
    'Bluetooth hat nicht geklappt. Schalte Bluetooth und Standort am Gerät ein und schließ andere Apps, die mit dem Klavier verbunden sind. Ist es in den Bluetooth-Einstellungen gekoppelt, entferne es dort.',
}

/** Das Klavier, verbunden über USB oder wahlweise über Bluetooth. */
export class Piano {
  private readonly usb: WebMidi
  private readonly bluetooth: BluetoothMidi

  private onMessage: (data: Uint8Array, time: number) => void = () => {}
  private onStatus: (status: PianoStatus) => void = () => {}

  constructor() {
    const notify = () => this.onStatus(this.status)
    this.usb = new WebMidi((data, time) => this.onMessage(data, time), notify)
    this.bluetooth = new BluetoothMidi((data, time) => {
      // Hängt das Klavier zugleich am Kabel, käme sonst jeder Ton doppelt.
      if (this.usb.status.state !== 'connected') this.onMessage(data, time)
    }, notify)
  }

  /** Verbindet das Klavier mit der gezeigten Seite und meldet ihr sofort den Stand. */
  attach(onMessage: (data: Uint8Array, time: number) => void, onStatus: (status: PianoStatus) => void): void {
    this.onMessage = onMessage
    this.onStatus = onStatus
    onStatus(this.status)
  }

  get status(): PianoStatus {
    const usb = this.usb.status
    const bluetooth = this.bluetooth.status
    const names = usb.state === 'connected' ? usb.names : bluetooth.state === 'connected' ? [bluetooth.name] : []
    const connected = names.length > 0
    const busy = bluetooth.state === 'connecting' || bluetooth.state === 'lost'
    return {
      connected,
      names,
      help: usb.state === 'connected' || connected ? '' : (BLUETOOTH_HELP[bluetooth.state] ?? USB_HELP[usb.state]),
      offerUsb: !connected && !busy && usb.state === 'idle',
      offerBluetooth: !connected && !busy && BluetoothMidi.available,
    }
  }

  /** Verbindet über USB ohne Nachfrage, wenn das früher schon erlaubt wurde. */
  reconnect(): Promise<void> {
    return this.usb.reconnect()
  }

  connectUsb(): Promise<void> {
    return this.usb.connect()
  }

  connectBluetooth(): Promise<void> {
    return this.bluetooth.connect()
  }
}
