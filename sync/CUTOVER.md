# Safe gateway cutover (not deployed)

The current production frontend still uses the original hosted service. The Worker on this branch reads and conditionally writes only `vudh1/bloom:data:bloom-family.enc.json`. Missing snapshots fail closed; it cannot initialize an empty database.

## Deployment prerequisites
- Cloudflare Worker under the owner's account, with a fine-grained GitHub Contents read/write token restricted to vudh1/bloom as the GITHUB_TOKEN secret.
- SYNC_AUTH must be the existing family authorization value (base64url of SHA-256 of UTF-8 "bloom-auth-v1:" followed by the existing family seed). Derive locally on a trusted device; never commit or transmit the seed or token in chat.
- Deploy from this branch's sync directory using Wrangler. Keep the production frontend unchanged until verification.

## Cutover
1. Export records from all devices with unsynced changes. Make sure all devices have synced to the old gateway. Temporarily stop writes on all old clients; ideally freeze writes at the old gateway.
2. Run the existing Bloom backup workflow manually after writes are frozen. Verify it succeeded and that the new encrypted snapshot matches the live snapshot. Keep a copy of its Git blob/commit reference.
3. Disable the old-gateway-to-Bloom backup workflow before allowing the new Worker to write, and ensure no run remains active. Otherwise a scheduled backup can overwrite new data.
4. Read the new Worker's authenticated /sync endpoint from a trusted client and verify the existing encryption key decrypts the snapshot; compare event IDs and contents with the old gateway. Do not write any synthetic medical records.
5. Set the frontend's FAMILY_URL to the new Worker /sync URL, release an updated service worker, and deploy. Confirm all devices are on the new endpoint before resuming recording; reconcile any local-only records using the existing event merge.
6. Verify real new records propagate across devices and the Bloom data branch advances. Keep the old service and repository until verified; do not delete them as part of staging.

Rollback requires preserving and merging events from both endpoints, not replacing newer data with an old snapshot.
