# Bloom — Baby tracker

A mobile-first web app for sleep, diapers, nursing, bottles, activities, pumping and growth. Use More to log solids, medicine, temperature, milestones and notes. Settings opens the original labor and movement tracker with its own CSV tools.

- Tap Baby to name a profile, add children or choose ml or oz. Profiles and entries share the existing family event stream. Display preferences, schedules and reminders stay on this device.
- Tap Start sleep or use a tracker to enter an earlier start time. Nursing timers show both sides and the previous feed. Start a bottle timer without a volume and enter the amount when finished. Live clocks continue across reloads. End a pumping timer to enter output. Tap any entry to edit or delete.
- History has week and month calendars with color filters and editable entries. History exports the selected child's entries to CSV. Treat exports as sensitive plaintext. Mixed diapers count once overall and in both wet and dirty counts. Sleep is split at local midnight. Other sessions count on their start date.
- Reports include empty days in averages. Plan uses recent intervals for a rough sleep estimate from two months. Reminders appear in the open app only. Text log recognizes a limited set of phrases locally. This is a record keeper, not medical monitoring or professional guidance.
- Run the in-memory regression checks with `node baby.test.cjs` on Node 22 or later.

## Use Bloom — free, no account required

Open the public app at **[vudh1.github.io/bloom](https://vudh1.github.io/bloom/)**. Anyone can use Bloom to track baby care, edit records and export CSV history. No GitHub account, family link, or setup is required for individual use.

- On a phone, open the website in your browser; on iPhone, use Safari → Share → Add to Home Screen for an app-like experience.
- By default, records are saved locally in that browser or installed app. Each device has its own independent history; opening the public URL does not connect you to another family's records.
- The app works offline after its first successful load. Export your history regularly, especially before clearing browser storage, uninstalling, or changing devices.

## Self-host Bloom for your family (optional cross-device sync)

If you want multiple devices to share your own private, synchronized history, we recommend forking this repository into your own GitHub account and deploying your own instance. The public demo's sync service is configured for a single existing family; it is not a public multi-family sync service. A fork and GitHub Pages alone provide an independent local-mode app, not automatic synchronization.

1. Fork [this repository](https://github.com/vudh1/bloom/fork), copying only the `main` branch. Do not copy the original family's `data` branch or encrypted snapshots.
2. In your fork's Settings → Pages, deploy from the `main` branch, folder `/ (root)`. Your URL will be `https://YOUR-USERNAME.github.io/YOUR-REPO/`.
3. To enable sync, create your own empty `data` branch and deploy your own authenticated sync gateway (for example, a Cloudflare Worker). The reference implementation is in `sync/worker.mjs`; it requires configuration for your fork, Pages origin, and encrypted data file. It is not a turnkey deployment. Remove or disable the inherited family backup workflow before enabling your own sync; it targets the original service. Configure a new backup workflow only for your own gateway and repository if needed.
4. Generate a new random family encryption seed (32 bytes, encoded as unpadded base64url). Configure the frontend's `FAMILY_URL` to your own gateway's `/sync` endpoint and `FAMILY_ID` to the base64url SHA-256 digest of the UTF-8 string `bloom-family-id:` followed by your seed. Configure the gateway's `SYNC_AUTH` secret with the equivalent digest using the prefix `bloom-auth-v1:`. The reference Worker also needs a repository-restricted GitHub Contents read/write token stored as the `GITHUB_TOKEN` secret. Never commit the seed, authentication secret, or GitHub token.
5. Deploy the configured app, then open your own Pages URL with the private fragment `#family=YOUR-SEED` on each trusted device. Verify that the devices show the same history and that new records synchronize before relying on this setup.

Your family's data and credentials must remain separate from the original deployment. Keep your private link secure and export CSV backups regularly. Public GitHub repositories can expose encrypted snapshot sizes and commit timing; use a separate private storage repository where appropriate. Forking and hosting the local-mode app do not require setting up a gateway.

## Deploy the original instance
Open **Settings → Pages → Build and deployment** for this repository. Select **Deploy from a branch**, branch **main**, folder **/(root)**, and Save. Expected site: https://vudh1.github.io/bloom/ . After the first successful HTTPS load, the service worker caches the app shell for offline use. On iPhone, use Safari → Share → Add to Home Screen. Offline storage is best-effort and can be cleared by the OS or browser; export important records.

## Existing single-family sync (original instance)

Open the private family link once in each trusted browser. It carries the family encryption seed in the URL fragment. The app remembers the pairing, merges existing local events, and syncs after changes, on reconnect, on foreground, and every ten seconds while visible. Settings can copy the link to another device. The ordinary public URL on a new browser records locally.

Each upload uses AES-GCM with a fresh IV. The hosted sync service stores the encrypted snapshot with conditional writes. A GitHub Action copies changed ciphertext to `data:bloom-family.enc.json` on a five-minute schedule (GitHub may delay scheduled runs). The service can restore that snapshot if its live copy is missing. The live sync service and branch expose ciphertext size and timing. Keep the family link private. The previous direct GitHub and configurable Worker setup have been retired.

## Features
- Start/end contractions; start-to-start frequency, duration, last-hour totals; elapsed timers derived from timestamps.
- Manual contraction entry, optional end time/intensity, correction and removal.
- Quick baby movements, focused counting sessions, manual movement totals.
- Exact timestamp or relative-time display; filterable history; CSV and recent summary export.
- Local-first storage, offline shell, automatic light/dark theme and optional care-team phone link.

## Family notifications

Paired devices show pop-up alerts for newly synchronized contraction and movement records while Bloom is open. Alerts are on by default and can be disabled per device in Settings. The first synchronization establishes a baseline, existing records are not replayed, and CSV restores are excluded. Records received more than two minutes after entry do not generate alerts. The device that recorded an event does not alert for its own event.

In Settings, **Enable foreground device alerts** optionally requests system permission on supported browsers (on iPhone, use an installed Home Screen web app). System notifications use generic text to avoid exposing medical details on the lock screen. This is not background Web Push: the current gateway supports only encrypted snapshot sync, and browsers may suspend the page when closed, backgrounded or locked. Reliable closed-app notifications require a separate authenticated push-capable gateway and subscription management. Do not rely on these alerts for urgent medical communication.

Background push registration is shown only when Bloom is running as an installed app. Ordinary browser tabs can still add, edit, delete and sync records, and send push notifications to registered family devices, without registering themselves. An optional background Web Push implementation is available in [`push/`](push/README.md). It requires deploying and configuring a separate authenticated relay before closed-app notifications can work. The default hosted app continues foreground-only alerts until that setup is complete.

## Safety
Contact the maternity care team when labor is suspected, especially if a C-section is planned. Reduced or changed fetal movement warrants prompt contact; reaching a movement target does not establish fetal wellbeing. Follow individualized instructions; this is a log, not a substitute for care. Seek emergency help for severe symptoms.

## Limitations
GitHub is not a real-time database, and browser timers can suspend when the screen locks. Elapsed time is recalculated from timestamps on resume. Records are stored on the device and as encrypted snapshots in public Git history if sync is enabled; no claim of medical-grade security or reliability


## Migration notes

Bloom uses the same hosted sync gateway and family key as the original tracker. Open the new app with the fragment from your existing private link; local browser records do not automatically move between installed apps. Keep the old app and repository until the new app shows all records and the new encrypted backup is verified. The hosted gateway's own recovery configuration may still reference the original repository. The legacy Worker is retained for reference, not deployed by this migration
