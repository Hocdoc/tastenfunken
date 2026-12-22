export interface PacketMessage {
  data: Uint8Array
  /** So viele Millisekunden vor dem letzten Ereignis des Pakets fand dieses statt. */
  earlier: number
}

/** Datenbytes je Nachrichtenart, nach dem oberen Halbbyte des Status */
const DATA_BYTES: Record<number, number> = { 0x8: 2, 0x9: 2, 0xa: 2, 0xb: 2, 0xc: 1, 0xd: 1, 0xe: 2 }

/**
 * Zerlegt Pakete nach dem Standard „MIDI over Bluetooth LE“ in einzelne MIDI-Nachrichten.
 * Ein Paket beginnt mit einem Kopfbyte, vor den Nachrichten stehen Zeitstempel. Gleiche
 * Statusbytes dürfen fehlen, und SysEx kann sich über mehrere Pakete ziehen. SysEx und
 * Systemnachrichten werden übersprungen, die App braucht sie nicht.
 */
export class PacketParser {
  private inSysex = false

  parse(packet: Uint8Array): PacketMessage[] {
    const found: { data: Uint8Array; at: number }[] = []
    if (packet.length < 2 || packet[0]! < 0x80) return []
    let status = 0
    let stamp = -1
    let at = 0
    let i = 1

    while (i < packet.length) {
      let byte = packet[i]!
      if (byte >= 0x80) {
        // Die unteren 7 Bit der Uhrzeit in Millisekunden. Sie laufen im Paket höchstens über.
        const next = byte & 0x7f
        if (stamp >= 0) at += (next - stamp + 128) % 128
        stamp = next
        i++
        if (i >= packet.length) break
        byte = packet[i]!
        if (byte >= 0xf8) {
          // Echtzeitnachrichten bestehen aus einem Byte und dürfen überall stehen.
          i++
          continue
        }
        if (byte >= 0xf0) {
          this.inSysex = byte === 0xf0
          status = 0
          i++
          continue
        }
        if (byte >= 0x80) {
          this.inSysex = false
          status = byte
          i++
        }
      }
      const length = DATA_BYTES[status >> 4]
      if (this.inSysex || length === undefined) {
        // Inhalt von SysEx oder Daten ohne bekannten Status
        i++
        continue
      }
      const data = packet.subarray(i, i + length)
      if (data.length < length || data.some((value) => value >= 0x80)) break
      found.push({ data: Uint8Array.of(status, ...data), at })
      i += length
    }
    return found.map((message) => ({ data: message.data, earlier: at - message.at }))
  }
}
