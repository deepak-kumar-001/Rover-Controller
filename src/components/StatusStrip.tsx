import { BatteryMedium, Bluetooth, Wifi, WifiOff } from 'lucide-react'
import { useRoverStore } from '../store/useRoverStore'

export function StatusStrip() {
  const { radio, livekit, battery, gpsFix, latency, alerts, bleMode } = useRoverStore()
  const alertText = alerts.has('estop') ? 'EMERGENCY STOP / DRIVE LOCKED' : alerts.has('radio') ? 'CONTROLLER RADIO LOST' : alerts.has('camera') ? 'CAMERA LOST' : alerts.has('offline') ? 'CAR PHONE OFFLINE' : alerts.has('gps') ? 'GPS LOST' : alerts.has('battery') ? 'LOW BATTERY' : ''
  return <><header className="status-strip"><div className="status-brand"><span className="mini-beacon" />ROVER <b>/ CTRL</b></div><div className="status-items"><span className={radio === 'connected' ? 'ok' : 'bad'}><Bluetooth size={14} />{radio === 'connected' ? `${bleMode.toUpperCase()} RADIO` : 'RADIO LOST'}</span><span className={livekit === 'connected' ? 'ok' : 'muted'}>{livekit === 'connected' ? <Wifi size={14} /> : <WifiOff size={14} />}{livekit === 'connected' ? 'LIVEKIT LINK' : 'LIVEKIT IDLE'}</span><span><BatteryMedium size={14} />{battery}%</span><span className={gpsFix ? 'ok' : 'bad'}>GPS {gpsFix ? 'FIX' : 'LOST'}</span><span className="latency">RTT {latency === null ? '—' : `${latency} ms`}</span></div></header>{alertText && <div className="alert-banner"><span className="alert-dot" />{alertText}</div>}</>
}
