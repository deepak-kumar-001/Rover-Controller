# Rover Controller — implementation plan

## Implementation approach

Build a Vite + React + TypeScript PWA with a small Vercel-compatible `/api` token service. The frontend is organized around four boundaries: configuration and persistent UI state, the packet protocol, the BLE transport, and the LiveKit telemetry/video adapter. Mock BLE is the default and behaves like a connected radio with delayed acknowledgements so joystick direction, stop repetition, latency, and debug logging can be verified without hardware. Real BLE uses Web Bluetooth behind the same interface and keeps firmware UUIDs in one config module.

The drive surface is safety-first: the joystick emits snapped 8-way button masks at 20 Hz only while held, releases and lifecycle interruptions emit three stop packets, emergency stop latches the UI until Resume, and the Screen Wake Lock is held on Drive when available. A heartbeat runs at 5 Hz while idle. LiveKit is optional at runtime: the app can show a stable mock video/telemetry surface until a valid controller token and LiveKit environment are available, while the token API remains server-only and never exposes secrets to the client.

The map uses Leaflet/OpenStreetMap with a live rover marker and telemetry card. The app shell is installable with an application-owned manifest and service worker that caches only shell assets; driving itself never depends on that worker. The project keeps `CAR001` as the default vehicle ID in one config constant and passes it through settings, room names, token requests, and packet encoding.

## Project structure

- `src/config.ts` — default vehicle, BLE UUID placeholders, timing constants, and safe client-side runtime settings.
- `src/services/protocol.ts` — 8-byte command/ack protocol, button masks, CRC-8, builders and parsers.
- `src/services/ble.ts` — common BLE transport plus MockBle and Web Bluetooth RealBle implementations.
- `src/services/livekit.ts` — LiveKit join/refresh/data-message adapter and telemetry normalization.
- `src/store/useRoverStore.ts` — Zustand state for session, radio, vehicle settings, telemetry, alerts, debug packets, and driving lock.
- `src/hooks/useRoverController.ts` — command scheduler, joystick handling, lifecycle stop safety, heartbeat, wake lock, and BLE wiring.
- `src/components/*` — Login, drive video surface, joystick, status/alerts, map, settings, tabs, and shared controls.
- `src/App.tsx` and `src/styles.css` — screen routing and field-console visual system.
- `api/controller-token.ts`, `api/car-token.ts` — constant-time passcode/device-key protected LiveKit JWT endpoints with CORS and per-IP rate limiting.
- `tests/protocol.test.ts` — CRC, packet builder/parser, and direction-mask coverage.
- `public/manifest.webmanifest`, `public/sw.js`, `public/manus-routes.json` — install metadata, shell-only worker, and route declaration.

## Design

Three possible styles: “Night Watch Command Deck” (0.06), “Industrial Utility Ledger” (0.08), and “Neon Arcade Rover” (0.04). Choose **Night Watch Command Deck**.

### Design Movement
A restrained industrial field-console aesthetic inspired by night operations rooms, ruggedized tablets, and aviation instrument panels.

### Core Principles
- Operational clarity over decoration: each control has a clear state and consequence.
- Dark canvas, luminous instrumentation: amber and mint indicate state without overwhelming the video.
- Dense but breathable: information sits in stacked strips and floating panels rather than generic dashboard cards.
- Safety is visible: radio loss, low battery, emergency lock, and stale telemetry are never hidden.

### Color Philosophy
Near-black blue-gray surfaces create a low-glare driving environment. A warm amber is the ownable interaction color for speed, focus, and active controls; mint marks healthy telemetry; signal red is reserved for irreversible or unsafe conditions. Secondary slate text keeps data legible without competing with the controls.

### Layout Paradigm
A full-bleed viewport with an edge-anchored instrument rail: video or map occupies the field, while controls dock to the lower and side edges as translucent “equipment modules.” Mobile landscape is the primary composition, with portrait fallback stacking the controls without changing the hierarchy.

### Signature Elements
- A thin amber “signal trace” line under the top status strip.
- Monospace telemetry labels paired with oversized numeric readouts.
- Rounded-square controls with small corner rivets and a subtle scanline texture.

### Interaction Philosophy
Controls feel physical and deliberate. Joystick input is immediate, packet state is echoed in the debug feed, and risky actions require obvious lock/unlock states rather than hidden confirmation dialogs. Hover is secondary; touch targets are large and keep labels readable in sunlight or low light.

### Animation
Use quick 120–180 ms transitions for panel state, a slow 3 s pulse for connected signal indicators, and a restrained 1.8 s sweep for the signal trace. Never animate the video or map unnecessarily. Emergency lock transitions should snap to red with a brief glow, then remain still.

### Typography System
Use `Barlow Condensed` for headings and compact labels, with `IBM Plex Mono` for telemetry, packet logs, and numeric indicators. Headings are uppercase with generous tracking; body labels are sentence case; values use tabular numerals and never rely on color alone.

### Brand Essence
A calm, tactile rover command deck for operators who need to drive safely before the hardware is fully wired. Personality: vigilant, tactile, composed.

### Brand Voice
Headlines and CTAs are concise operational instructions. Example lines: “LINK CHECK / RADIO READY” and “HOLD TO DRIVE · RELEASE TO STOP.”

### Wordmark & Logo
A compact rover beacon mark: a squared amber beacon over a two-line chassis, paired with the wordmark `ROVER / CTRL` rather than a generic car icon.

### Signature Brand Color
Signal Amber `#F2B84B` — warm enough to feel like a physical indicator lamp, distinctive against the cool navy-black instrument field.
