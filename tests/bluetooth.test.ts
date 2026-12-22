import { expect, test } from 'vitest'
import { PacketParser } from '../src/bluetooth-packet'

const parse = (...bytes: number[]) => new PacketParser().parse(Uint8Array.from(bytes))
const messages = (...bytes: number[]) => parse(...bytes).map(({ data }) => [...data])

test('einzelner Anschlag', () => {
  expect(messages(0x80, 0x80, 0x90, 60, 100)).toEqual([[0x90, 60, 100]])
})

test('mehrere Nachrichten in einem Paket, jede mit Zeitstempel', () => {
  const found = parse(0x80, 0x8a, 0x90, 60, 100, 0x8f, 0x90, 64, 90, 0x94, 0xb0, 64, 127)
  expect(found.map(({ data }) => [...data])).toEqual([
    [0x90, 60, 100],
    [0x90, 64, 90],
    [0xb0, 64, 127],
  ])
  expect(found.map(({ earlier }) => earlier)).toEqual([10, 5, 0])
})

test('der Zeitstempel darf im Paket überlaufen', () => {
  expect(parse(0x80, 0xfe, 0x90, 60, 100, 0x83, 0x90, 64, 90).map(({ earlier }) => earlier)).toEqual([5, 0])
})

test('gleicher Status wird weggelassen, mit und ohne neuen Zeitstempel', () => {
  expect(messages(0x80, 0x80, 0x90, 60, 100, 64, 90, 0x81, 67, 80)).toEqual([
    [0x90, 60, 100],
    [0x90, 64, 90],
    [0x90, 67, 80],
  ])
})

test('Programmwechsel hat nur ein Datenbyte', () => {
  expect(messages(0x80, 0x80, 0xc0, 5, 0x80, 0x80, 60, 0)).toEqual([
    [0xc0, 5],
    [0x80, 60, 0],
  ])
})

test('Echtzeitnachrichten stören die Umgebung nicht', () => {
  expect(messages(0x80, 0x80, 0x90, 60, 100, 0x81, 0xfe, 0x82, 64, 90)).toEqual([
    [0x90, 60, 100],
    [0x90, 64, 90],
  ])
})

test('SysEx über mehrere Pakete wird übersprungen, danach geht es normal weiter', () => {
  const parser = new PacketParser()
  const run = (...bytes: number[]) => parser.parse(Uint8Array.from(bytes)).map(({ data }) => [...data])
  expect(run(0x80, 0x80, 0xf0, 0x7e, 0x01, 0x02)).toEqual([])
  expect(run(0x80, 0x03, 0x04, 0x05)).toEqual([])
  expect(run(0x80, 0x06, 0x81, 0xf7, 0x82, 0x90, 60, 100)).toEqual([[0x90, 60, 100]])
})

test('unvollständige oder fremde Daten werden verworfen', () => {
  expect(messages()).toEqual([])
  expect(messages(0x80)).toEqual([])
  expect(messages(0x12, 0x80, 0x90, 60, 100)).toEqual([])
  expect(messages(0x80, 0x80, 0x90, 60)).toEqual([])
  expect(messages(0x80, 0x80, 0x90, 60, 100, 0x81)).toEqual([[0x90, 60, 100]])
})
