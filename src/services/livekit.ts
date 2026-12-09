import { Room, RoomEvent, Track, type RemoteTrack, type RemoteTrackPublication, type RemoteParticipant } from 'livekit-client'

export interface RoverTelemetry {
  gps?: { ts: number; lat: number; lng: number; acc: number; speed: number; heading: number }
  health?: { ts: number; battery: number; charging: boolean; net: string; tempC: number; camera: string; gpsFix: boolean }
  event?: { ts: number; type: string }
}

export type LiveKitCallbacks = {
  onTelemetry: (telemetry: RoverTelemetry) => void
  onVideo: (track: RemoteTrack | null) => void
  onState: (state: 'connecting' | 'connected' | 'disconnected' | 'unavailable') => void
}

export class LiveKitTelemetry {
  room?: Room
  private refreshTimer?: number
  private callbacks: LiveKitCallbacks
  constructor(callbacks: LiveKitCallbacks) { this.callbacks = callbacks }

  async join(vehicleId: string, passcode: string): Promise<void> {
    this.callbacks.onState('connecting')
    try {
      const response = await fetch('/api/controller-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vehicleId, passcode }) })
      if (!response.ok) throw new Error('Invalid controller passcode')
      const { token, url } = await response.json() as { token: string; url: string }
      const room = new Room({ adaptiveStream: true, dynacast: true })
      this.room = room
      room.on(RoomEvent.TrackSubscribed, (track, publication) => { if (track.kind === Track.Kind.Video) this.callbacks.onVideo(track) })
      room.on(RoomEvent.TrackUnsubscribed, (track) => { if (track.kind === Track.Kind.Video) this.callbacks.onVideo(null) })
      room.on(RoomEvent.ParticipantDisconnected, () => this.callbacks.onState('disconnected'))
      room.on(RoomEvent.Disconnected, () => this.callbacks.onState('disconnected'))
      room.on(RoomEvent.DataReceived, (payload) => {
        try {
          const message = JSON.parse(new TextDecoder().decode(payload)) as Record<string, unknown> & { topic?: string }
          const value: RoverTelemetry = message.topic === 'gps'
            ? { gps: (message.gps ?? message) as NonNullable<RoverTelemetry['gps']> }
            : message.topic === 'health'
              ? { health: (message.health ?? message) as NonNullable<RoverTelemetry['health']> }
              : message.topic === 'event'
                ? { event: (message.event ?? message) as NonNullable<RoverTelemetry['event']> }
                : message as RoverTelemetry
          this.callbacks.onTelemetry(value)
        } catch { /* Ignore malformed car data packets. */ }
      })
      await room.connect(url, token, { autoSubscribe: true })
      this.callbacks.onState('connected')
      this.refreshTimer = window.setInterval(() => void this.refresh(vehicleId, passcode), 45 * 60_000)
    } catch (error) {
      this.callbacks.onState('unavailable')
      throw error
    }
  }

  private async refresh(vehicleId: string, passcode: string): Promise<void> {
    if (!this.room) return
    try {
      const response = await fetch('/api/controller-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vehicleId, passcode }) })
      if (response.ok) { await response.json(); this.room.disconnect(); await this.join(vehicleId, passcode) }
    } catch { /* Keep the current room alive until LiveKit disconnects. */ }
  }

  leave(): void { window.clearInterval(this.refreshTimer); this.room?.disconnect(); this.room = undefined }
}
