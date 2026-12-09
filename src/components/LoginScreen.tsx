import { useState } from 'react'
import { Radio, ShieldCheck } from 'lucide-react'
import { CONTROLLER_SESSION_KEY } from '../config'
import { useRoverStore } from '../store/useRoverStore'

export function LoginScreen() {
  const [passcode, setPasscode] = useState(sessionStorage.getItem(CONTROLLER_SESSION_KEY) ?? '')
  const [error, setError] = useState('')
  const login = useRoverStore((state) => state.login)
  const setPasscodeInStore = useRoverStore((state) => state.setPasscode)
  const vehicleId = useRoverStore((state) => state.vehicleId)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError('')
    const response = await fetch('/api/controller-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vehicleId, passcode }) })
    if (!response.ok) { setError('ACCESS DENIED / CHECK PASSCODE'); return }
    sessionStorage.setItem(CONTROLLER_SESSION_KEY, passcode); setPasscodeInStore(passcode); login()
  }
  return <main className="login-screen"><div className="login-panel"><div className="brand-lockup"><span className="beacon-mark"><i /></span><div><p className="eyebrow">FIELD CONSOLE 01</p><h1>ROVER <span>/</span> CTRL</h1></div></div><p className="login-copy">Secure operator access for vehicle <strong>{vehicleId}</strong>.</p><form onSubmit={submit}><label htmlFor="passcode">CONTROLLER PASSCODE</label><input id="passcode" type="password" inputMode="numeric" autoComplete="one-time-code" value={passcode} onChange={(event) => setPasscode(event.target.value)} placeholder="••••••••" required /><button className="primary-button" type="submit"><ShieldCheck size={17} /> AUTHENTICATE</button>{error && <p className="error-text">{error}</p>}</form><div className="login-foot"><Radio size={14} /> HTTPS / SESSION-BOUND / LIVEKIT READY</div></div></main>
}
