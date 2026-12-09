import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Circle } from 'lucide-react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useRef } from 'react'
import type { Direction } from '../services/protocol'

type PadDirection = Exclude<Direction, 'stop'>
const vectors: Record<PadDirection, [number, number]> = {
  forward: [0, -1], 'forward-left': [-1, -1], 'forward-right': [1, -1], left: [-1, 0], right: [1, 0], back: [0, 1], 'back-left': [-1, 1], 'back-right': [1, 1],
}
const icons: Record<PadDirection, typeof ArrowUp> = { forward: ArrowUp, 'forward-left': ArrowUpLeft, 'forward-right': ArrowUpRight, left: ArrowLeft, right: ArrowRight, back: ArrowDown, 'back-left': ArrowDownLeft, 'back-right': ArrowDownRight }
const labels: Record<PadDirection, string> = { forward: 'FWD', 'forward-left': 'FWD LEFT', 'forward-right': 'FWD RIGHT', left: 'LEFT', right: 'RIGHT', back: 'BACK', 'back-left': 'BACK LEFT', 'back-right': 'BACK RIGHT' }

export function DirectionalPad({ disabled, onVector, onStop }: { disabled?: boolean; onVector: (x: number, y: number) => void; onStop: () => void }) {
  const active = useRef(false)
  const press = (direction: PadDirection, event: ReactPointerEvent<HTMLButtonElement>) => { if (disabled) return; active.current = true; event.currentTarget.setPointerCapture(event.pointerId); const [x, y] = vectors[direction]; onVector(x, y) }
  const release = () => { if (!active.current) return; active.current = false; onStop() }
  const button = (direction: PadDirection) => { const Icon = icons[direction]; return <button key={direction} className={`direction-button direction-${direction}`} aria-label={labels[direction]} disabled={disabled} onPointerDown={(event) => press(direction, event)} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}><Icon size={30} strokeWidth={2.2} /></button> }
  return <div className={`direction-module ${disabled ? 'disabled' : ''}`}><div className="module-label"><span>DIRECTION CONTROL</span><span>HOLD TO DRIVE</span></div><div className="direction-pad">{button('forward-left')}{button('forward')}{button('forward-right')}{button('left')}<span className="direction-center"><Circle size={15} /></span>{button('right')}{button('back-left')}{button('back')}{button('back-right')}</div><p className="hold-note">RELEASE ANY BUTTON TO STOP</p></div>
}
