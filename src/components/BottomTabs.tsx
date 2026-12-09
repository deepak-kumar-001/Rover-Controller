import { Gauge, Map, Settings } from 'lucide-react'
import { useRoverStore, type Screen } from '../store/useRoverStore'

export function BottomTabs() {
  const screen = useRoverStore((state) => state.screen); const set = useRoverStore((state) => state.set)
  const tabs: Array<[Screen, string, typeof Gauge]> = [['drive', 'DRIVE', Gauge], ['map', 'MAP', Map], ['settings', 'SETTINGS', Settings]]
  return <nav className="bottom-tabs">{tabs.map(([id, label, Icon]) => <button key={id} className={screen === id ? 'active' : ''} onClick={() => set({ screen: id })}><Icon size={18} /><span>{label}</span>{screen === id && <i />}</button>)}</nav>
}
