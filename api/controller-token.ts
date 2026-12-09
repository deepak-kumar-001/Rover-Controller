import type { ApiRequest, ApiResponse } from './_shared'
import { bodyOf, constantTimeEqual, cors, handleOptions, limited, livekitToken, send } from './_shared'

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  cors(res)
  if (handleOptions(req, res)) return
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' })
  if (limited(req)) return send(res, 429, { error: 'Rate limit exceeded' })
  const { vehicleId = 'CAR001', passcode } = bodyOf(req)
  if (typeof vehicleId !== 'string' || !vehicleId || typeof passcode !== 'string') return send(res, 400, { error: 'vehicleId and passcode are required' })
  if (!constantTimeEqual(passcode, process.env.CONTROLLER_PASSCODE)) return send(res, 401, { error: 'Invalid passcode' })
  if (!process.env.LIVEKIT_URL) return send(res, 500, { error: 'LiveKit server configuration is missing' })
  try {
    const token = await livekitToken('ctrl-user', vehicleId, { roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: false }, 60 * 60)
    return send(res, 200, { token, url: process.env.LIVEKIT_URL })
  } catch {
    return send(res, 500, { error: 'Unable to create controller token' })
  }
}
