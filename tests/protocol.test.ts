import { describe, expect, it } from 'vitest'
import { Button, PacketType, buildAck, buildPacket, buttonsForDirection, crc8, directionFromVector, parseAck } from '../src/services/protocol'

describe('rover protocol', () => {
  it('computes CRC-8 with polynomial 0x07 and init 0', () => {
    expect(crc8([])).toBe(0)
    expect(crc8([0x01, 0x02, 0x03])).toBe(0x48)
  })

  it('builds an 8-byte drive packet with a valid CRC', () => {
    const packet = buildPacket(PacketType.Drive, 1, 255, Button.Forward | Button.Left)
    expect(Array.from(packet)).toEqual([0xa5, 0x01, 0x01, 0xff, 0x05, 0x00, 0x00, 0x5a])
    expect(crc8(packet.slice(1, 7))).toBe(packet[7])
  })

  it('parses signed ack values and state bits', () => {
    const ack = parseAck(buildAck(1, 9, -70, -3, 0b111))
    expect(ack).toMatchObject({ vehicleId: 1, sequence: 9, rssi: -70, snr: -3, failsafeActive: true, estopLatched: true, relaysEnergised: true })
  })

  it('rejects malformed or CRC-invalid acknowledgements', () => {
    const packet = buildAck(1, 1)
    packet[7] ^= 0xff
    expect(parseAck(packet)).toBeNull()
    expect(parseAck(new Uint8Array(7))).toBeNull()
  })

  it('snaps vectors to the eight legal directions and dead zone', () => {
    expect(directionFromVector(0, -1)).toBe('forward')
    expect(directionFromVector(1, -1)).toBe('forward-right')
    expect(directionFromVector(-1, 0)).toBe('left')
    expect(directionFromVector(0, 0)).toBe('stop')
    expect(buttonsForDirection('back-left')).toBe(Button.Back | Button.Left)
    expect(buttonsForDirection('forward-right') & Button.Back).toBe(0)
    expect(buttonsForDirection('forward-right') & Button.Left).toBe(0)
  })
})
