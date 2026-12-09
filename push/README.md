# Activate background Web Push

This optional relay is independent of the live encrypted family-sync gateway. It receives a separate family-derived authorization secret, opaque event IDs, limited event categories, device IDs, and browser push subscription endpoints and keys. Contextual notifications use RFC 8291 encrypted Web Push; older subscriptions receive generic notifications until refreshed. The relay sees the category (such as contraction start or movement), but no record timestamps, durations, movement totals, family seed, sync authentication token, or GitHub token. Device lock-screen settings control visibility.

## Deploy the existing production relay

Use the production Worker named `bloom-family-push`. Check the production runtime secret names with `npx wrangler@4 secret list --config push/wrangler.toml`. If either `PUSH_AUTH` or `VAPID_PRIVATE_JWK` is missing, restore the original value in **Runtime variables and secrets**. The separate Builds variables apply only during deployment. From the repository root run:

```sh
npx wrangler@4 deploy --config push/wrangler.toml --keep-vars
```

For Cloudflare Workers Builds, select branch `main`, root directory `push`, no build command, and deploy command `npx wrangler@4 deploy --config wrangler.toml --keep-vars`. An assets-directory deploy publishes Bloom HTML and leaves the API unavailable. Direct Wrangler deployment bypasses the Cloudflare GitHub App.

A deployed executable returns JSON and HTTP 403 to a direct visit to `/key`. A preflight from the Pages origin returns 204, and a request from that origin with missing or invalid family authorization returns 401. A 503 from the allowed origin indicates a missing runtime setting or binding. An empty 404 indicates that the request missed the API. Check registration from the paired Home Screen app to exercise authenticated storage. Test other devices sends a real notification labeled as a test from another family device and leaves records untouched.

## One-time setup for a new relay

Use a local checkout of the current main branch. Install Node.js if needed. Run from the repository root:

```sh
cd push
npx wrangler login
npx wrangler deploy
node -e "const {privateKey}=require('node:crypto').generateKeyPairSync('ec',{namedCurve:'prime256v1'});process.stdout.write(JSON.stringify(privateKey.export({format:'jwk'})))" | npx wrangler secret put VAPID_PRIVATE_JWK
```

Generate the VAPID key only once. Replacing it invalidates existing subscriptions. Store a secure backup of that private key if needed; never commit it. The configured VAPID subject is a public URL; edit the Worker configuration to use your own real contact URI for a fork.

Set the separate push authorization secret. In the following command, enter only the seed after `#family=` in your existing private family link, **not** the complete URL. The seed is entered without echo and is not committed or sent to Cloudflare; only the SHA-256 derivative is piped to Wrangler. Run in Bash or Zsh.

```sh
printf 'Existing private family seed: '
read -rs FAMILY_SEED
printf '\n'
printf '%s' "$FAMILY_SEED" | node -e "const c=require('node:crypto');let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',x=>s+=x);process.stdin.on('end',()=>{if(!/^[A-Za-z0-9_-]{43}$/.test(s)) {console.error('Invalid seed');process.exit(1)}process.stdout.write(c.createHash('sha256').update('bloom-push-auth-v1:'+s).digest('base64url'))})" | npx wrangler secret put PUSH_AUTH
unset FAMILY_SEED
```

Check that both secrets were set successfully. Record the public HTTPS workers.dev URL printed by Wrangler (or your own HTTPS custom domain). Edit **only** the public relay URL in the root `push-config.js`, commit it to main, and verify Pages deployment. Do not put secrets into frontend code or GitHub. The origin in `push/wrangler.toml` must match the deployed site's origin. The Worker is single-family; forking requires a separate relay, fresh VAPID credentials and the fork's family-specific authorization secret.

## Enable on devices

1. Open the already paired Home Screen app on iPhone (iOS 16.4+). Do not delete the app or clear its storage.
2. Open the installed Bloom app (not an ordinary browser tab), then Settings > Family notifications > Register this device for background push and allow system notifications. Repeat on each device that should receive alerts. Browser tabs can still edit, sync and send alerts; use Test other devices to verify.
3. From a second paired device running the updated code, add a new movement while the receiving device is closed or locked. Verify the notification and synced record. Test in both directions and with Focus settings enabled/disabled as appropriate.
4. To stop receiving background notifications, use Disable background push in Bloom or revoke permission in device settings.

## Limits and privacy

- New contractions and movements, edits, deletes, contraction endings and session changes are signaled after encrypted data sync. CSV restore and historical sync alone remain silent. A batch sends one summary of event categories.
- The device that records an event is excluded. Push subscriptions are per installation. Existing in-app alerts continue.
- The relay is optional and the data gateway is never migrated. It accepts only known push-provider HTTPS hosts and refuses redirects. Subscription endpoints and short-lived deduplication IDs reside in Cloudflare Durable Object storage. The relay has a 32-device limit. The client drops unsent signals older than two minutes; pending event IDs survive a reload when local storage is available. A recent ID is sent only after a successful sync confirms it. Temporary provider rejections are retried per recipient while the sender can run. Browser/push-service delivery is best effort; it is not suitable for urgent medical communication.
- The relay does not have a direct hook into the hosted sync gateway. If the sender is using an old Bloom version, is offline, or is closed before signaling, recipients may not be notified even though records eventually sync. A production gateway-integrated push outbox would be more durable.
- A push provider acceptance confirms that the provider received the request. Use a locked receiving device to check display and Focus behavior.
