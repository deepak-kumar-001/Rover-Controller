import { useEffect } from 'react'
import { BottomTabs } from './components/BottomTabs'
import { DriveScreen } from './components/DriveScreen'
import { LoginScreen } from './components/LoginScreen'
import { MapScreen } from './components/MapScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { LiveKitTelemetry } from './services/livekit'
import { useRoverStore } from './store/useRoverStore'

export default function App() {
  const store = useRoverStore()
  useEffect(() => { const passcode = sessionStorage.getItem('rover-controller-passcode'); if (passcode) store.set({ passcode, authenticated: true }) }, [])
  useEffect(() => {
    if (!store.authenticated || !store.passcode) return
    const livekit = new LiveKitTelemetry({ onTelemetry: (telemetry) => store.applyTelemetry(telemetry), onVideo: (track) => store.set({ videoTrack: track }), onState: (livekitState) => store.set({ livekit: livekitState }) })
    void livekit.join(store.vehicleId, store.passcode).catch(() => store.set({ livekit: 'unavailable' }))
    return () => livekit.leave()
  }, [store.authenticated, store.passcode, store.vehicleId])
  useEffect(() => { const interval = window.setInterval(() => { const current = useRoverStore.getState(); const now = Date.now(); current.setAlert('gps', !current.gps || now - current.gps.ts > 5000 || !current.gpsFix); current.setAlert('battery', current.battery < 20); current.setAlert('camera', current.livekit === 'connected' && !current.videoTrack); current.setAlert('offline', current.livekit === 'disconnected') }, 1000); return () => window.clearInterval(interval) }, [])
  if (!store.authenticated) return <LoginScreen />
  return <main className="app-shell">{store.screen === 'drive' && <DriveScreen />}{store.screen === 'map' && <MapScreen />}{store.screen === 'settings' && <SettingsScreen />}<BottomTabs /></main>
}
