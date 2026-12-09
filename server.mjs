import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { AccessToken } from 'livekit-server-sdk'

const root = fileURLToPath(new URL('.', import.meta.url))
const dist = join(root, 'dist')
const port = Number(process.env.PORT || 3000)
const hits = new Map()
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' }

function equal(left, right) { if (typeof left !== 'string' || typeof right !== 'string' || !left || !right) return false; const a = Buffer.from(left); const b = Buffer.from(right); return a.length === b.length && timingSafeEqual(a, b) }
function limited(req) { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').split(',')[0].trim(); const now = Date.now(); const recent = (hits.get(ip) || []).filter((time) => now - time < 60_000); recent.push(now); hits.set(ip, recent); return recent.length > 10 }
function cors(res) { res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-device-key'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Cache-Control', 'no-store') }
function json(res, status, body) { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(body)) }
function body(req) { return new Promise((resolve, reject) => { let raw = ''; req.on('data', (chunk) => { raw += chunk; if (raw.length > 100_000) req.destroy() }); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}) } catch { reject(new Error('invalid json')) } }); req.on('error', reject) }) }
async function issue(identity, vehicleId, grants, ttl) { if (!process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) throw new Error('LiveKit server configuration is missing'); const token = new AccessToken(process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET, { identity, ttl }); token.addGrant({ room: vehicleId, ...grants }); return token.toJwt() }
async function api(req, res, pathname) {
  cors(res); if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return true }; if (req.method !== 'POST') { json(res, 405, { error: 'Method not allowed' }); return true }; if (limited(req)) { json(res, 429, { error: 'Rate limit exceeded' }); return true }
  let input; try { input = await body(req) } catch { json(res, 400, { error: 'Invalid JSON' }); return true }
  const vehicleId = input.vehicleId || 'CAR001'; if (typeof vehicleId !== 'string' || !vehicleId) { json(res, 400, { error: 'vehicleId is required' }); return true }
  try {
    if (pathname === '/api/controller-token') { if (typeof input.passcode !== 'string' || !equal(input.passcode, process.env.CONTROLLER_PASSCODE)) { json(res, 401, { error: 'Invalid passcode' }); return true }; if (!process.env.LIVEKIT_URL) { json(res, 500, { error: 'LiveKit server configuration is missing' }); return true }; json(res, 200, { token: await issue('ctrl-user', vehicleId, { roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: false }, 60 * 60), url: process.env.LIVEKIT_URL }); return true }
    if (pathname === '/api/car-token') { if (typeof req.headers['x-device-key'] !== 'string' || !equal(req.headers['x-device-key'], process.env.CAR_DEVICE_KEY)) { json(res, 401, { error: 'Invalid device key' }); return true }; if (!process.env.LIVEKIT_URL) { json(res, 500, { error: 'LiveKit server configuration is missing' }); return true }; json(res, 200, { token: await issue(`car-${vehicleId}`, vehicleId, { roomJoin: true, canPublish: true, canPublishData: true, canSubscribe: false }, 24 * 60 * 60), url: process.env.LIVEKIT_URL }); return true }
  } catch { json(res, 500, { error: 'Unable to create token' }); return true }
  return false
}
async function staticFile(res, pathname) { const safe = normalize(pathname).replace(/^\/+/, ''); const requested = join(dist, safe); const candidate = existsSync(requested) && statSync(requested).isFile() ? requested : join(dist, 'index.html'); const type = contentTypes[extname(candidate)] || 'application/octet-stream'; res.statusCode = 200; res.setHeader('Content-Type', type); createReadStream(candidate).pipe(res) }

createServer(async (req, res) => { const pathname = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`).pathname; if (pathname === '/_app/health') { json(res, 200, { ok: true }); return }; if (pathname.startsWith('/api/')) { if (await api(req, res, pathname)) return }; try { await staticFile(res, pathname) } catch { res.statusCode = 500; res.end('Server error') } }).listen(port, '0.0.0.0', () => console.log(`Rover Controller listening on ${port}`))
