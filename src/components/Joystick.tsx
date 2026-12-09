import { useRef, useState } from 'react'
import { Crosshair } from 'lucide-react'

export function Joystick({ disabled, onVector, onStop }: { disabled?: boolean; onVector: (x: number, y: number) => void; onStop: () => void }) {
  const pad = useRef<HTMLDivElement>(null); const [point, setPoint] = useState({ x: 0, y: 0 }); const [active, setActive] = useState(false)
  const update = (event: React.PointerEvent) => { if (!pad.current || disabled) return; const rect = pad.current.getBoundingClientRect(); const x = Math.max(-1, Math.min(1, ((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)))); const y = Math.max(-1, Math.min(1, ((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)))); setPoint({ x, y }); onVector(x, y) }
  const stop = () => { setActive(false); setPoint({ x: 0, y: 0 }); onStop() }
  return <div className={`joystick-module ${disabled ? 'disabled' : ''}`}><div className="module-label"><span>DRIVE VECTOR</span><span>{active ? 'LIVE / HOLD' : 'IDLE / READY'}</span></div><div ref={pad} className="joystick-pad" onPointerDown={(event) => { if (disabled) return; setActive(true); pad.current?.setPointerCapture(event.pointerId); update(event) }} onPointerMove={(event) => active && update(event)} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}><div className="cross-lines" /><div className="joystick-knob" style={{ transform: `translate(calc(-50% + ${point.x * 48}px), calc(-50% + ${point.y * 48}px))` }}><Crosshair size={22} /></div><span className="axis top">FWD</span><span className="axis bottom">BACK</span><span className="axis left">LEFT</span><span className="axis right">RIGHT</span></div><p className="hold-note">HOLD TO MOVE · RELEASE TO STOP</p></div>
}
