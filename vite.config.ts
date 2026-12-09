import { timingSafeEqual } from 'node:crypto'
import { AccessToken } from 'livekit-server-sdk'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const hits = new Map<string, number[]>()

function equal(left: unknown, right: unknown): boolean {
  if (typeof left !== 'string' || typeof right !== 'string' || !left || !right) return false
  const a = Buffer.from(left); const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}
function limited(ip: string): boolean { const now = Date.now(); const recent = (hits.get(ip) ?? []).filter((time) => now - time < 60_000); recent.push(now); hits.set(ip, recent); return recent.length > 10 }
function json(res: { statusCode: number; setHeader: (name: string, value: string) => void; end: (body?: string) => void }, status: number, body: unknown): void { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(body)) }
function readBody(req: { on: (event: string, listener: (chunk?: Buffer) => void) => void }): Promise<Record<string, unknown>> { return new Promise((resolve, reject) => { let raw = ''; req.on('data', (chunk) => { raw += chunk?.toString() ?? '' }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) as Record<string, unknown> : {}) } catch { reject(new Error('Invalid JSON')) } }); req.on('error', reject) }) }
async function issue(identity: string, vehicleId: string, grants: Record<string, boolean>, ttl: number): Promise<string> { if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) throw new Error('LiveKit server configuration is missing'); const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { identity, ttl }); token.addGrant({ room: vehicleId, ...grants }); return token.toJwt() }

function previewApi(): Plugin {
  return { name: 'rover-controller-preview-api', configureServer(server) { server.middlewares.use((req, res, next) => {
    const pathname = new URL(req.url ?? '/', 'http://preview.local').pathname
    if (!pathname.startsWith('/api/')) { next(); return }
    res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-device-key'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return }
    if (req.method !== 'POST') { json(res, 405, { error: 'Method not allowed' }); return }
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? 'unknown').split(',')[0].trim(); if (limited(ip)) { json(res, 429, { error: 'Rate limit exceeded' }); return }
    void readBody(req).then(async (input) => {
      const vehicleId = input.vehicleId ?? 'CAR001'
      if (typeof vehicleId !== 'string' || !vehicleId) { json(res, 400, { error: 'vehicleId is required' }); return }
      if (pathname === '/api/controller-token') {
        if (!equal(input.passcode, process.env.CONTROLLER_PASSCODE)) { json(res, 401, { error: 'Invalid passcode' }); return }
        if (!process.env.LIVEKIT_URL) { json(res, 500, { error: 'LiveKit server configuration is missing' }); return }
        json(res, 200, { token: await issue('ctrl-user', vehicleId, { roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: false }, 60 * 60), url: process.env.LIVEKIT_URL }); return
      }
      if (pathname === '/api/car-token') {
        if (!equal(req.headers['x-device-key'], process.env.CAR_DEVICE_KEY)) { json(res, 401, { error: 'Invalid device key' }); return }
        if (!process.env.LIVEKIT_URL) { json(res, 500, { error: 'LiveKit server configuration is missing' }); return }
        json(res, 200, { token: await issue(`car-${vehicleId}`, vehicleId, { roomJoin: true, canPublish: true, canPublishData: true, canSubscribe: false }, 24 * 60 * 60), url: process.env.LIVEKIT_URL }); return
      }
      next()
    }).catch(() => json(res, 400, { error: 'Invalid JSON' }))
  }) } }
}

export default defineConfig({ plugins: [react(), previewApi()], server: { port: 3000, host: '0.0.0.0' }, build: { target: 'es2020' } })
