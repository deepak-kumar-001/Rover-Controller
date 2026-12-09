import { MapPin, Navigation, Ruler, Timer } from 'lucide-react'
import { DivIcon } from 'leaflet'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import { useEffect } from 'react'
import { useRoverStore } from '../store/useRoverStore'
import 'leaflet/dist/leaflet.css'

function Recenter({ lat, lng }: { lat: number; lng: number }) { const map = useMap(); useEffect(() => { map.setView([lat, lng], map.getZoom(), { animate: true }) }, [lat, lng, map]); return null }

export function MapScreen() {
  const { gps, gpsFix } = useRoverStore(); const point = gps ?? { lat: 37.7749, lng: -122.4194, acc: 0, speed: 0, heading: 0, ts: Date.now() }; const age = Math.max(0, Math.round((Date.now() - point.ts) / 1000))
  const icon = new DivIcon({ className: 'rover-div-icon', html: '<span>⌁</span>', iconSize: [42, 42], iconAnchor: [21, 21] })
  return <section className="map-screen"><div className="screen-heading"><div><p className="eyebrow">NAVIGATION / LIVE TELEMETRY</p><h2>ROVER POSITION</h2></div><span className={gpsFix ? 'fix-pill ok' : 'fix-pill bad'}><span />{gpsFix ? 'GPS FIX' : 'GPS LOST'}</span></div><div className="map-card"><div className="map-canvas"><MapContainer center={[point.lat, point.lng]} zoom={16} scrollWheelZoom className="leaflet-map"><TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><Marker position={[point.lat, point.lng]} icon={icon}><Popup><strong>ROVER / {useRoverStore.getState().vehicleId}</strong><br />{point.lat.toFixed(6)}, {point.lng.toFixed(6)}</Popup></Marker><Recenter lat={point.lat} lng={point.lng} /></MapContainer><div className="map-label label-one">MISSION SECTOR 04</div><div className="map-label label-two">OPENSTREETMAP / LIVE</div></div><div className="map-data"><div><span><MapPin size={14} />LATITUDE</span><strong>{point.lat.toFixed(6)}°</strong></div><div><span>LONGITUDE</span><strong>{point.lng.toFixed(6)}°</strong></div><div><span><Ruler size={14} />ACCURACY</span><strong>{point.acc.toFixed(1)} m</strong></div><div><span>Speed</span><strong>{point.speed.toFixed(1)} m/s</strong></div><div><span>HEADING</span><strong>{Math.round(point.heading)}°</strong></div><div><span><Timer size={14} />LAST UPDATE</span><strong>{age}s ago</strong></div></div></div></section>
}
