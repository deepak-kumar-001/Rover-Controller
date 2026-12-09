import { buildAck, parseAck, type AckPacket } from './protocol'
import { COMMAND_CHAR_UUID, SERVICE_UUID, STATUS_CHAR_UUID } from '../config'

export type BleStatus = 'connected' | 'connecting' | 'disconnected'
export type PacketListener = (packet: Uint8Array, ack: AckPacket | null) => void

export interface BleTransport {
  readonly mode: 'mock' | 'real'
  status: BleStatus
  connect(): Promise<void>
  disconnect(): void
  write(packet: Uint8Array): Promise<void>
  onPacket(listener: PacketListener): () => void
  onStatus(listener: (status: BleStatus) => void): () => void
}

export class MockBle implements BleTransport {
  readonly mode = 'mock' as const
  status: BleStatus = 'connected'
  private listeners = new Set<PacketListener>()
  private statusListeners = new Set<(status: BleStatus) => void>()
  private log: (packet: Uint8Array) => void

  constructor(log: (packet: Uint8Array) => void = () => undefined) { this.log = log }
  async connect(): Promise<void> { this.status = 'connected'; for (const listener of this.statusListeners) listener(this.status) }
  disconnect(): void { this.status = 'disconnected'; for (const listener of this.statusListeners) listener(this.status) }
  onPacket(listener: PacketListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  onStatus(listener: (status: BleStatus) => void): () => void { this.statusListeners.add(listener); return () => this.statusListeners.delete(listener) }
  async write(packet: Uint8Array): Promise<void> {
    this.log(packet)
    const delay = 40 + Math.floor(Math.random() * 81)
    await new Promise((resolve) => window.setTimeout(resolve, delay))
    const ack = buildAck(packet[2], packet[3], -45 - Math.floor(Math.random() * 25), 8 + Math.floor(Math.random() * 8))
    for (const listener of this.listeners) listener(ack, parseAck(ack))
  }
}

type BluetoothCharacteristic = { writeValueWithoutResponse(value: BufferSource): Promise<void>; startNotifications(): Promise<BluetoothCharacteristic>; addEventListener(type: string, listener: (event: Event) => void): void }
type BluetoothDevice = { gatt?: { connect(): Promise<{ getPrimaryService(uuid: string): Promise<{ getCharacteristic(uuid: string): Promise<BluetoothCharacteristic> }> }>; disconnect(): void }; addEventListener(type: string, listener: () => void): void }

declare global { interface Navigator { bluetooth?: { requestDevice(options: { filters: Array<{ services: string[] }> }): Promise<BluetoothDevice> } } }

export class RealBle implements BleTransport {
  readonly mode = 'real' as const
  status: BleStatus = 'disconnected'
  private command?: BluetoothCharacteristic
  private listeners = new Set<PacketListener>()
  private statusListeners = new Set<(status: BleStatus) => void>()
  private device?: BluetoothDevice
  private retryTimer?: number

  async connect(): Promise<void> {
    if (!navigator.bluetooth) throw new Error('Web Bluetooth is unavailable in this browser')
    this.status = 'connecting'; for (const listener of this.statusListeners) listener(this.status)
    this.device = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE_UUID] }] })
    this.device.addEventListener('gattserverdisconnected', () => { this.status = 'disconnected'; for (const listener of this.statusListeners) listener(this.status); this.retryTimer = window.setTimeout(() => void this.connect().catch(() => undefined), 2_000) })
    const server = await this.device.gatt?.connect()
    if (!server) throw new Error('Unable to connect to BLE GATT server')
    const service = await server.getPrimaryService(SERVICE_UUID)
    this.command = await service.getCharacteristic(COMMAND_CHAR_UUID)
    const status = await service.getCharacteristic(STATUS_CHAR_UUID)
    await status.startNotifications()
    status.addEventListener('characteristicvaluechanged', (event) => {
      const value = ((event.target as unknown) as BluetoothCharacteristic & { value?: DataView<ArrayBufferLike> }).value
      if (!value) return
      const packet = new Uint8Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength))
      for (const listener of this.listeners) listener(packet, parseAck(packet))
    })
    this.status = 'connected'; for (const listener of this.statusListeners) listener(this.status)
  }
  disconnect(): void { window.clearTimeout(this.retryTimer); this.device?.gatt?.disconnect(); this.status = 'disconnected'; for (const listener of this.statusListeners) listener(this.status) }
  async write(packet: Uint8Array): Promise<void> { if (!this.command) throw new Error('BLE command characteristic is not connected'); await this.command.writeValueWithoutResponse(packet as unknown as BufferSource) }
  onPacket(listener: PacketListener): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  onStatus(listener: (status: BleStatus) => void): () => void { this.statusListeners.add(listener); return () => this.statusListeners.delete(listener) }
}
