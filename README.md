# Bloom — Labor & Movement

A small, dependency-free mobile labor and fetal movement recording web app. No medical diagnosis or monitoring.

## Deploy
Open **Settings → Pages → Build and deployment** for this repository. Select **Deploy from a branch**, branch **main**, folder **/(root)**, and Save. Expected site: https://vudh1.github.io/bloom/ . After the first successful HTTPS load, the service worker caches the app shell for offline use. On iPhone, use Safari → Share → Add to Home Screen. Offline storage is best-effort and can be cleared by the OS or browser; export important records.

## Family sync

Open the private family link once in each trusted browser. It carries the family encryption seed in the URL fragment. The app remembers the pairing, merges existing local events, and syncs after changes, on reconnect, on foreground, and every ten seconds while visible. Settings can copy the link to another device. The ordinary public URL on a new browser records locally.

Each upload uses AES-GCM with a fresh IV. The hosted sync service stores the encrypted snapshot with conditional writes. A GitHub Action copies changed ciphertext to `data:bloom-family.enc.json` on a five-minute schedule (GitHub may delay scheduled runs). The service can restore that snapshot if its live copy is missing. The live sync service and branch expose ciphertext size and timing. Keep the family link private. The previous direct GitHub and configurable Worker setup have been retired.

## Features
- Start/end contractions; start-to-start frequency, duration, last-hour totals; elapsed timers derived from timestamps.
- Manual contraction entry, optional end time/intensity, correction and removal.
- Quick baby movements, focused counting sessions, manual movement totals.
- Exact timestamp or relative-time display; filterable history; CSV and recent summary export.
- Local-first storage, offline shell, automatic light/dark theme and optional care-team phone link.

## Safety
Contact the maternity care team when labor is suspected, especially if a C-section is planned. Reduced or changed fetal movement warrants prompt contact; reaching a movement target does not establish fetal wellbeing. Follow individualized instructions; this is a log, not a substitute for care. Seek emergency help for severe symptoms.

## Limitations
GitHub is not a real-time database, and browser timers can suspend when the screen locks. Elapsed time is recalculated from timestamps on resume. Records are stored on the device and as encrypted snapshots in public Git history if sync is enabled; no claim of medical-grade security or reliability


## Migration notes

Bloom uses the same hosted sync gateway and family key as the original tracker. Open the new app with the fragment from your existing private link; local browser records do not automatically move between installed apps. Keep the old app and repository until the new app shows all records and the new encrypted backup is verified. The hosted gateway's own recovery configuration may still reference the original repository. The legacy Worker is retained for reference, not deployed by this migration.
