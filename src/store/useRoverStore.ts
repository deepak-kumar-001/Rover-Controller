import { create } from 'zustand'
import { DEFAULT_VEHICLE_ID } from '../config'
import type { RoverTelemetry } from '../services/livekit'

export type SpeedLevel = 'Low' | 'Medium' | 'High'
export type Screen = 'drive' | 'map' | 'settings'
export type AlertKind = 'radio' | 'gps' | 'camera' | 'offline' | 'battery' | 'estop'
export type DebugEntry = { at: number; packet: string; label: string; sequence: number }

export interface RoverState {
  passcode: string
  authenticated: boolean
  vehicleId: string
  speedLevel: SpeedLevel
  startingSpeed: SpeedLevel
  bleMode: 'mock' | 'real'
  commandTimeout: number
  screen: Screen
  radio: 'connected' | 'connecting' | 'lost'
  livekit: 'connecting' | 'connected' | 'disconnected' | 'unavailable'
  battery: number
  gpsFix: boolean
  gps?: NonNullable<RoverTelemetry['gps']>
  health?: NonNullable<RoverTelemetry['health']>
  videoTrack: unknown
  latency: number | null
  estop: boolean
  alerts: Set<AlertKind>
  debug: DebugEntry[]
  set: (patch: Partial<RoverState>) => void
  setPasscode: (passcode: string) => void
  login: () => void
  logout: () => void
  applyTelemetry: (telemetry: RoverTelemetry) => void
  addDebug: (entry: DebugEntry) => void
  setAlert: (kind: AlertKind, active: boolean) => void
}

export const useRoverStore = create<RoverState>((set) => ({
  passcode: '', authenticated: false, vehicleId: DEFAULT_VEHICLE_ID, speedLevel: 'Low', startingSpeed: 'Low', bleMode: 'mock', commandTimeout: 450,
  screen: 'drive', radio: 'connected', livekit: 'disconnected', battery: 78, gpsFix: true, gps: { ts: Date.now(), lat: 37.7749, lng: -122.4194, acc: 4.2, speed: 0, heading: 0 },
  videoTrack: null, latency: null, estop: false, alerts: new Set(), debug: [],
  set: (patch) => set(patch),
  setPasscode: (passcode) => set({ passcode }),
  login: () => set({ authenticated: true }),
  logout: () => { sessionStorage.removeItem('rover-controller-passcode'); set({ authenticated: false, passcode: '', livekit: 'disconnected' }) },
  applyTelemetry: (telemetry) => set((state) => {
    const next = { ...state }
    if (telemetry.gps) { next.gps = telemetry.gps; next.gpsFix = true }
    if (telemetry.health) { next.health = telemetry.health; next.battery = telemetry.health.battery; next.gpsFix = telemetry.health.gpsFix }
    return next
  }),
  addDebug: (entry) => set((state) => ({ debug: [entry, ...state.debug].slice(0, 80) })),
  setAlert: (kind, active) => set((state) => { const alerts = new Set(state.alerts); active ? alerts.add(kind) : alerts.delete(kind); return { alerts } }),
}))
