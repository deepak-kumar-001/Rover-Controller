export const PACKET_SIZE = 8
export const START_BYTE = 0xa5
export const DEFAULT_VEHICLE_ID = 1

export const PacketType = {
  Drive: 0x01,
  EmergencyStop: 0x02,
  Heartbeat: 0x03,
  Resume: 0x04,
} as const

export const Button = {
  Forward: 1 << 0,
  Back: 1 << 1,
  Left: 1 << 2,
  Right: 1 << 3,
  Speed: 1 << 4,
  Precision: 1 << 5,
} as const

export type Direction = 'forward' | 'back' | 'left' | 'right' | 'forward-left' | 'forward-right' | 'back-left' | 'back-right' | 'stop'

export interface AckPacket {
  type: 0x81
  vehicleId: number
  sequence: number
  rssi: number
  snr: number
  failsafeActive: boolean
  estopLatched: boolean
  relaysEnergised: boolean
}

export function crc8(bytes: Uint8Array | number[]): number {
  let crc = 0
  for (const value of bytes) {
    crc ^= value & 0xff
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff
    }
  }
  return crc
}

export function buildPacket(type: number, vehicleId: number, sequence: number, buttons = 0, flags = 0): Uint8Array {
  const packet = new Uint8Array(PACKET_SIZE)
  packet[0] = START_BYTE
  packet[1] = type & 0xff
  packet[2] = vehicleId & 0xff
  packet[3] = sequence & 0xff
  packet[4] = buttons & 0xff
  packet[5] = 0
  packet[6] = flags & 0xff
  packet[7] = crc8(packet.slice(1, 7))
  return packet
}

export function buildAck(vehicleId: number, sequence: number, rssi = -52, snr = 12, state = 0): Uint8Array {
  const packet = new Uint8Array(PACKET_SIZE)
  packet[0] = START_BYTE
  packet[1] = 0x81
  packet[2] = vehicleId & 0xff
  packet[3] = sequence & 0xff
  packet[4] = rssi & 0xff
  packet[5] = snr & 0xff
  packet[6] = state & 0xff
  packet[7] = crc8(packet.slice(1, 7))
  return packet
}

export function parseAck(packet: ArrayLike<number>): AckPacket | null {
  if (packet.length !== PACKET_SIZE || packet[0] !== START_BYTE || packet[1] !== 0x81) return null
  const bytes = Uint8Array.from(Array.from(packet))
  if (crc8(bytes.slice(1, 7)) !== bytes[7]) return null
  return {
    type: 0x81,
    vehicleId: bytes[2],
    sequence: bytes[3],
    rssi: bytes[4] > 127 ? bytes[4] - 256 : bytes[4],
    snr: bytes[5] > 127 ? bytes[5] - 256 : bytes[5],
    failsafeActive: Boolean(bytes[6] & 1),
    estopLatched: Boolean(bytes[6] & 2),
    relaysEnergised: Boolean(bytes[6] & 4),
  }
}

export function buttonsForDirection(direction: Direction): number {
  const map: Record<Direction, number> = {
    forward: Button.Forward,
    back: Button.Back,
    left: Button.Left,
    right: Button.Right,
    'forward-left': Button.Forward | Button.Left,
    'forward-right': Button.Forward | Button.Right,
    'back-left': Button.Back | Button.Left,
    'back-right': Button.Back | Button.Right,
    stop: 0,
  }
  return map[direction]
}

export function directionFromVector(x: number, y: number, deadZone = 0.2): Direction {
  const magnitude = Math.hypot(x, y)
  if (magnitude < deadZone) return 'stop'
  const angle = Math.atan2(x, -y)
  const octant = Math.round(angle / (Math.PI / 4))
  const directions: Direction[] = ['forward', 'forward-right', 'right', 'back-right', 'back', 'back-left', 'left', 'forward-left']
  return directions[(octant + 8) % 8]
}

export function packetHex(packet: ArrayLike<number>): string {
  return Array.from(packet, (byte) => byte.toString(16).padStart(2, '0')).join(' ')
}
