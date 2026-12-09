import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useRoverStore } from '../store/useRoverStore'
import { DRIVE_HZ, HEARTBEAT_HZ, SPEED_PULSE_MS, STOP_GAP_MS, STOP_REPEAT } from '../config'
import { MockBle, RealBle, type BleTransport } from '../services/ble'
import { buildPacket, Button, buttonsForDirection, directionFromVector, PacketType, packetHex, type Direction } from '../services/protocol'

function vehicleByte(vehicleId: string): number { const match = vehicleId.match(/(\d+)$/); return match ? Number(match[1]) & 0xff : 1 }

export function useRoverController() {
  const bleMode = useRoverStore((state) => state.bleMode)
  const vehicleId = useRoverStore((state) => state.vehicleId)
  const speedLevel = useRoverStore((state) => state.speedLevel)
  const estop = useRoverStore((state) => state.estop)
  const screen = useRoverStore((state) => state.screen)
  const set = useRoverStore((state) => state.set)
  const addDebug = useRoverStore((state) => state.addDebug)
  const setAlert = useRoverStore((state) => state.setAlert)
  const sequence = useRef(0); const heldButtons = useRef(0); const idleTicks = useRef(0); const interval = useRef<number>(); const transport = useRef<BleTransport>(); const wakeLock = useRef<WakeLockSentinel | null>(null); const ackTimes = useRef(new Map<number, number>()); const lastDirection = useRef<Direction>('stop')

  const makeTransport = useCallback(() => {
    transport.current?.disconnect()
    const next = bleMode === 'mock' ? new MockBle((packet) => addDebug({ at: Date.now(), packet: packetHex(packet), label: 'TX', sequence: packet[3] })) : new RealBle()
    transport.current = next
    next.onStatus?.((status) => { set({ radio: status === 'connected' ? 'connected' : status === 'connecting' ? 'connecting' : 'lost' }); setAlert('radio', status !== 'connected') })
    next.onPacket((packet, ack) => { if (!ack) return; const started = ackTimes.current.get(ack.sequence); if (started !== undefined) { set({ latency: Math.round(performance.now() - started) }); ackTimes.current.delete(ack.sequence) }; addDebug({ at: Date.now(), packet: packetHex(packet), label: 'ACK', sequence: ack.sequence }) })
    void next.connect().then(() => { set({ radio: 'connected' }); setAlert('radio', false) }).catch(() => { set({ radio: 'lost' }); setAlert('radio', true) })
    return next
  }, [addDebug, bleMode, set, setAlert])

  const send = useCallback(async (type: number, buttons = 0, flags = 0) => {
    const radio = transport.current ?? makeTransport(); const seq = sequence.current; sequence.current = (seq + 1) & 0xff
    const packet = buildPacket(type, vehicleByte(vehicleId), seq, buttons, flags); ackTimes.current.set(seq, performance.now())
    try { await radio.write(packet) } catch { set({ radio: 'lost' }); setAlert('radio', true) }
  }, [makeTransport, set, setAlert, vehicleId])

  const stop = useCallback(() => { heldButtons.current = 0; lastDirection.current = 'stop'; for (let i = 0; i < STOP_REPEAT; i += 1) window.setTimeout(() => void send(PacketType.Drive, 0), i * STOP_GAP_MS) }, [send])
  const emergencyStop = useCallback(() => { heldButtons.current = 0; set({ estop: true }); setAlert('estop', true); for (let i = 0; i < STOP_REPEAT; i += 1) window.setTimeout(() => void send(PacketType.EmergencyStop, 0, 1), i * STOP_GAP_MS) }, [send, set, setAlert])
  const resume = useCallback(() => { set({ estop: false }); setAlert('estop', false); void send(PacketType.Resume, 0) }, [send, set, setAlert])
  const setVector = useCallback((x: number, y: number) => { if (estop) return; const direction = directionFromVector(x, y); lastDirection.current = direction; heldButtons.current = buttonsForDirection(direction) }, [estop])
  const pulseSpeed = useCallback(() => { if (estop) return; heldButtons.current |= Button.Speed; void send(PacketType.Drive, heldButtons.current); window.setTimeout(() => { heldButtons.current &= ~Button.Speed; set({ speedLevel: speedLevel === 'Low' ? 'Medium' : speedLevel === 'Medium' ? 'High' : 'Low' }) }, SPEED_PULSE_MS) }, [estop, send, set, speedLevel])
  const pair = useCallback(() => makeTransport(), [makeTransport])

  useEffect(() => { makeTransport(); return () => { void stop(); transport.current?.disconnect(); window.clearInterval(interval.current) } }, [makeTransport, stop])
  useEffect(() => { interval.current = window.setInterval(() => { if (estop) return; if (heldButtons.current) { idleTicks.current = 0; void send(PacketType.Drive, heldButtons.current) } else if (++idleTicks.current >= DRIVE_HZ / HEARTBEAT_HZ) { idleTicks.current = 0; void send(PacketType.Heartbeat, 0) } }, 1000 / DRIVE_HZ); return () => window.clearInterval(interval.current) }, [estop, send])
  useEffect(() => { const onInterrupt = () => { if (document.hidden || !document.hasFocus()) stop() }; document.addEventListener('visibilitychange', onInterrupt); window.addEventListener('blur', onInterrupt); return () => { document.removeEventListener('visibilitychange', onInterrupt); window.removeEventListener('blur', onInterrupt) } }, [stop])
  useEffect(() => { if (screen !== 'drive') { void wakeLock.current?.release(); wakeLock.current = null; return }; void navigator.wakeLock?.request('screen').then((lock) => { wakeLock.current = lock }).catch(() => undefined); return () => { void wakeLock.current?.release(); wakeLock.current = null } }, [screen])

  return { setVector, stop, emergencyStop, resume, pulseSpeed, pair, lastDirection: lastDirection.current }
}
