# Rover Controller

Rover Controller is a mobile-first Progressive Web App for driving a remote-controlled rover from Android Chrome. The default Mock BLE transport makes the UI and packet path testable before the ESP32 firmware is available. The app is designed for landscape driving and uses a field-console layout with a full-bleed LiveKit camera surface, safety controls, telemetry, and a Leaflet/OpenStreetMap map.

## Environment variables

Set these only on the server or in the Vercel project settings. Never place real values in frontend code or commit a `.env` file.

```text
LIVEKIT_URL=https://your-livekit-instance.livekit.cloud
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
CONTROLLER_PASSCODE=...
CAR_DEVICE_KEY=...
```

`/api/controller-token` accepts `POST { vehicleId, passcode }`, compares the passcode in constant time, and returns a one-hour subscribe-only controller token. `/api/car-token` accepts `POST { vehicleId }` with `x-device-key`, compares the device key in constant time, and returns a 24-hour publish/data-only token. Both endpoints include CORS headers and a simple 10 requests/minute/IP limit. The default vehicle is `CAR001`.

## Development

```bash
pnpm install
pnpm dev
```

The frontend runs on port 3000. Mock BLE is selected by default and echoes acknowledgements after a random 40–120 ms delay. The packet monitor shows transmitted command bytes and acknowledgement packets. The protocol tests can be run with `pnpm test`; the production build is `pnpm build`.

## Deploy to Vercel

Import this repository into Vercel. The included `vercel.json` keeps the single-page app fallback on the frontend while `/api/*` is handled by the TypeScript serverless functions. Set all five environment variables in Vercel for Preview and Production as appropriate, then deploy with the Vercel Git integration or:

```bash
pnpm install
pnpm build
npx vercel --prod
```

The token service never returns API keys, API secrets, passcodes, or device keys to the browser.

## Install on Android

Open the deployed HTTPS URL in Chrome on Android, authenticate with the controller passcode, then use Chrome’s three-dot menu and choose **Add to Home screen** or **Install app**. Launch the installed icon in landscape. Keep the tab focused while driving; the app uses Screen Wake Lock where Android permits it and sends repeated STOP packets if the tab is hidden, loses focus, or the joystick pointer is released.

## BLE modes

Settings → Vehicle Link controls the BLE transport. **Mock** is the default and is intended for demos, UI work, and acceptance checks without hardware. **Real** uses Web Bluetooth, filters by `SERVICE_UUID`, writes packets with `writeValueWithoutResponse`, and subscribes to `STATUS_CHAR_UUID` notifications. Update `SERVICE_UUID`, `COMMAND_CHAR_UUID`, and `STATUS_CHAR_UUID` in `src/config.ts` to match the ESP32 firmware. Pairing requires one tap; disconnects retry every two seconds and surface a red radio-lost alert.

## Safety and protocol

The joystick has a 0.2 dead zone and snaps to forward, back, left, right, or four diagonals. It sends at 20 packets/second while held and sends 5 Hz heartbeats while idle. Every release or lifecycle interruption sends three STOP packets. The speed button sends the S bit for about 150 ms and cycles Low → Medium → High. E-stop sends type `0x02` with the emergency flag three times and locks driving until Resume sends type `0x04`.

The protocol is implemented in `src/services/protocol.ts`: eight bytes, start `0xA5`, types `0x01`–`0x04`, vehicle byte, wrapping sequence, button bits, reserved byte, flags, and CRC-8 polynomial `0x07` with init `0x00`. Ack parsing validates the same CRC and decodes RSSI, SNR, failsafe, e-stop, and relay state.
