# Bloom — Labor & Movement

A small, dependency-free mobile labor and fetal movement recording web app. No medical diagnosis or monitoring.

## Deploy
Open **Settings → Pages → Build and deployment** for this repository. Select **Deploy from a branch**, branch **main**, folder **/(root)**, and Save. Expected site: https://vudh1.github.io/constraction-timer/ . After the first successful HTTPS load, the service worker caches the app shell for offline use. On iPhone, use Safari → Share → Add to Home Screen. Offline storage is best-effort and can be cleared by the OS or browser; export important records.

## Private multi-device sync
The application repository is public. Never store medical records or tokens here.
1. Create a dedicated **private** GitHub repository (e.g. `bloom-private-data`), initialize with a README, and use its main branch or create a dedicated data branch.
2. Create a fine-grained personal access token restricted to that repository, with **Contents: Read and write** and default read-only Metadata. Set a short expiry. Never paste it into a GitHub issue, source file, or chat.
3. On each trusted device open Bloom → Settings, enter owner/repository, existing branch, and token, then Connect & sync. A device can use its own token or the same restricted token. Tokens stay in memory only; reconnect after reload or app termination.
4. Both devices poll roughly every 10 seconds when visible, and after edits or returning to the foreground. Confirm Synced before relying on another device's display.

The app verifies repository privacy and branch access during connection. It writes a JSON event log to `bloom-events.json`. Event IDs and SHA-conditional updates merge concurrent writes; failures leave local records intact. Two offline devices can still create overlapping contractions, so review History and use one primary recorder when possible. Git retains deleted records in commit history. Do not make the private repository public. A GitHub Pages site shares an origin with other Pages projects under the same owner; browser storage and in-memory token access are not isolated against malicious same-origin scripts. For stronger privacy use a dedicated origin and a server-side sync gateway with authenticated access. Do not use this app on shared/untrusted devices.

## Features
- Start/end contractions; start-to-start frequency, duration, last-hour totals; elapsed timers derived from timestamps.
- Manual contraction entry, optional end time/intensity, correction and removal.
- Quick baby movements, focused counting sessions, manual movement totals.
- Exact timestamp or relative-time display; filterable history; CSV and recent summary export.
- Local-first storage, offline shell, automatic light/dark theme and optional care-team phone link.

## Safety
Contact the maternity care team when labor is suspected, especially if a C-section is planned. Reduced or changed fetal movement warrants prompt contact; reaching a movement target does not establish fetal wellbeing. Follow individualized instructions; this is a log, not a substitute for care. Seek emergency help for severe symptoms.

## Limitations
GitHub is not a real-time database, and browser timers can suspend when the screen locks. Elapsed time is recalculated from timestamps on resume. Records are stored on the device and in private Git history if sync is enabled; no claim of medical-grade security or reliability
