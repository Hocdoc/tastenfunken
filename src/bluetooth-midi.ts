import { PacketParser } from './bluetooth-packet'

const SERVICE = '03b80e5a-ede8-4b33-a751-6ce34ec4c700'
const CHARACTERISTIC = '7772e5db-3868-4112-a1a9-f2669d106bf3'
const TIMEOUT = 15_000
/** Wartezeiten vor den Versuchen, eine abgebrochene Verbindung wiederherzustellen */
const RETRIES = [500, 2000, 5000]

export type BluetoothStatus =
  | { state: 'idle' }
  | { state: 'connecting' }
  | { state: 'lost' }
  | { state: 'failed' }
  | { state: 'connected'; name: string }

/** Verbindet ein Klavier direkt über Web Bluetooth, vor allem für Chrome auf Android. */
export class BluetoothMidi {
  static readonly available = 'bluetooth' in navigator
  status: BluetoothStatus = { state: 'idle' }
  private device: BluetoothDevice | null = null
  private parser = new PacketParser()

  constructor(
    private readonly onMessage: (data: Uint8Array, time: number) => void,
    private readonly onStatus: () => void,
  ) {
    // Das Klavier nimmt nur eine Verbindung an. Beim Schließen der Seite muss sie frei werden.
    addEventListener('pagehide', () => this.release())
  }

  /** Zeigt die Geräteauswahl des Browsers. Muss aus einer Nutzeraktion heraus aufgerufen werden. */
  async connect(): Promise<void> {
    if (this.status.state === 'connecting') return
    let device: BluetoothDevice
    try {
      device = await navigator.bluetooth.requestDevice({
        // Der Name hilft, falls ein Gerät den MIDI-Dienst nicht ankündigt.
        filters: [{ services: [SERVICE] }, { namePrefix: 'adsilent' }],
        optionalServices: [SERVICE],
      })
    } catch (error) {
      // Auswahl geschlossen. Alles andere, etwa ausgeschaltetes Bluetooth, braucht einen Hinweis.
      const cancelled = error instanceof DOMException && error.name === 'NotFoundError' && /cancel/i.test(error.message)
      this.setStatus({ state: cancelled ? 'idle' : 'failed' })
      return
    }
    this.release()
    this.device = device
    device.addEventListener('gattserverdisconnected', this.onDisconnected)
    this.setStatus({ state: 'connecting' })
    if (!(await this.open(device)) && this.device === device) {
      this.release()
      this.setStatus({ state: 'failed' })
    }
  }

  private async open(device: BluetoothDevice): Promise<boolean> {
    let timer = 0
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('timeout')), TIMEOUT)
      })
      await Promise.race([this.subscribe(device), timeout])
    } catch {
      return false
    } finally {
      clearTimeout(timer)
    }
    if (this.device !== device || !device.gatt?.connected) return false
    this.setStatus({ state: 'connected', name: device.name || 'Bluetooth-Klavier' })
    return true
  }

  private async subscribe(device: BluetoothDevice): Promise<void> {
    const server = await device.gatt!.connect()
    const service = await server.getPrimaryService(SERVICE)
    const characteristic = await service.getCharacteristic(CHARACTERISTIC)
    this.parser = new PacketParser()
    characteristic.addEventListener('characteristicvaluechanged', this.onValue)
    await characteristic.startNotifications()
  }

  private readonly onValue = (event: Event): void => {
    const value = (event.target as BluetoothRemoteGATTCharacteristic).value
    if (!value) return
    const now = performance.now()
    const packet = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    for (const { data, earlier } of this.parser.parse(packet)) this.onMessage(data, (now - earlier) / 1000)
  }

  private readonly onDisconnected = (event: Event): void => {
    const device = event.target as BluetoothDevice
    // Abbrüche während des Verbindens behandelt der laufende Versuch.
    if (device === this.device && this.status.state === 'connected') void this.restore(device)
  }

  private async restore(device: BluetoothDevice): Promise<void> {
    this.setStatus({ state: 'lost' })
    for (const delay of RETRIES) {
      await new Promise((resolve) => setTimeout(resolve, delay))
      if (this.device !== device) return
      if (await this.open(device)) return
      if (this.device !== device) return
      device.gatt?.disconnect()
    }
    this.release()
    this.setStatus({ state: 'failed' })
  }

  private release(): void {
    const { device } = this
    if (!device) return
    this.device = null
    device.removeEventListener('gattserverdisconnected', this.onDisconnected)
    device.gatt?.disconnect()
    this.setStatus({ state: 'idle' })
  }

  private setStatus(status: BluetoothStatus): void {
    this.status = status
    this.onStatus()
  }
}
