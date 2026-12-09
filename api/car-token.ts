import type { ApiRequest, ApiResponse } from './_shared'
import { bodyOf, constantTimeEqual, cors, handleOptions, limited, livekitToken, send } from './_shared'

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  cors(res)
  if (handleOptions(req, res)) return
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' })
  if (limited(req)) return send(res, 429, { error: 'Rate limit exceeded' })
  const deviceKey = req.headers['x-device-key']
  if (typeof deviceKey !== 'string' || !constantTimeEqual(deviceKey, process.env.CAR_DEVICE_KEY)) return send(res, 401, { error: 'Invalid device key' })
  const { vehicleId = 'CAR001' } = bodyOf(req)
  if (typeof vehicleId !== 'string' || !vehicleId) return send(res, 400, { error: 'vehicleId is required' })
  if (!process.env.LIVEKIT_URL) return send(res, 500, { error: 'LiveKit server configuration is missing' })
  try {
    const token = await livekitToken(`car-${vehicleId}`, vehicleId, { roomJoin: true, canPublish: true, canPublishData: true, canSubscribe: false }, 24 * 60 * 60)
    return send(res, 200, { token, url: process.env.LIVEKIT_URL })
  } catch {
    return send(res, 500, { error: 'Unable to create car token' })
  }
}
