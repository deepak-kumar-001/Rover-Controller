import { AccessToken } from 'livekit-server-sdk'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { timingSafeEqual } from 'node:crypto'

export type ApiRequest = IncomingMessage & { body?: unknown; method?: string; headers: IncomingMessage['headers'] }
export type ApiResponse = ServerResponse & { status: (code: number) => ApiResponse; json: (body: unknown) => void; setHeader: (name: string, value: string) => ApiResponse; end: () => void }

const hits = new Map<string, number[]>()

export function constantTimeEqual(left: string | undefined, right: string | undefined): boolean {
  if (typeof left !== 'string' || typeof right !== 'string' || !left || !right) return false
  const a = Buffer.from(left)
  const b = Buffer.from(right)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function cors(res: ApiResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-device-key')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Cache-Control', 'no-store')
}

export function limited(req: ApiRequest): boolean {
  const forwarded = req.headers['x-forwarded-for']
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket.remoteAddress ?? 'unknown'
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < 60_000)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > 10
}

export function bodyOf(req: ApiRequest): { vehicleId?: string; passcode?: string } {
  if (req.body && typeof req.body === 'object') return req.body as { vehicleId?: string; passcode?: string }
  return {}
}

export function send(res: ApiResponse, status: number, body: unknown): void {
  res.status(status).json(body)
}

export async function livekitToken(identity: string, room: string, grants: Record<string, boolean>, ttlSeconds: number): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY
  const apiSecret = process.env.LIVEKIT_API_SECRET
  if (!apiKey || !apiSecret) throw new Error('LiveKit server configuration is missing')
  const token = new AccessToken(apiKey, apiSecret, { identity, ttl: ttlSeconds })
  token.addGrant({ room, ...grants })
  return token.toJwt()
}

export function handleOptions(req: ApiRequest, res: ApiResponse): boolean {
  cors(res)
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return true
  }
  return false
}
