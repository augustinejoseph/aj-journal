# Native Android Journal contracts — 2026-12-17

Source changes only. No production migration, deployment or real account/media operation was performed.

Android defaults to `https://journal.ajoseph.dev`. Before connecting it, apply the new additive `0003_native_devices` migration with the existing deployment process, then deploy this source. Back up the database and test migration/upgrade on staging first. Existing browser authentication, same-origin checks and Google owner policy remain in place.

## Authorization

Android opens `/native/connect?challenge=<S256>&state=<random>` in the browser. The existing Google login and owner allowlist authorize a confirmation form. A same-origin POST issues a random, five-minute code, stored only as a hash and bound to the PKCE challenge/state. The owner chooses **Return to Android app**, opening an Android `intent:` link for `ajjournal://journal/native/callback?code=...&state=...`; Android verifies the exact scheme/host/path and its stored state. The dedicated scheme avoids same-site HTTPS navigation staying in the browser; the existing HTTPS callback remains supported. A paste-code fallback uses the same PKCE exchange. Neither path gives browser cookies to Android.

`POST /api/native/exchange` with `{code, verifier, state}` consumes the code using atomic DELETE RETURNING, then issues an opaque 30-day Journal credential. Device credentials are stored as hashes server-side and encrypted using Android Keystore on the device. Expired/invalid credentials block sync without discarding records. Android rotates credentials during sync in their last seven days; **Reconnect** reauthorizes if required. `POST /api/native/rotate` rotates a credential using compare-and-swap, invalidating its predecessor; `POST /api/native/revoke` revokes it. An expired/already revoked credential can be removed locally. Sign-out offers sync first, local retention or explicit permanent local discard. Offline sign-out cannot confirm revocation and leaves the connection intact.

`public/.well-known/assetlinks.json` contains this workstation's existing **development** certificate and `com.aj.apps.dev`. Serve it at `https://journal.ajoseph.dev/.well-known/assetlinks.json`. It is a public certificate fingerprint, never a private signing key. Release `com.aj.apps` needs its eventual release certificate in an additional association; no release key was generated. Do not treat a debug association as release signing setup.

## Sync and media

Bearer-only `/api/native/...` routes do not accept browser cookies. Every request rechecks expiry, revocation and the existing owner allowlist. Database-backed rate limits allow 120 exchanges/minute globally, 10 owner authorization codes/minute and 600 API requests/minute/device. Rate buckets persist across serverless instances. Tokens must only be sent to the configured HTTPS origin; signed private media URLs receive no token.

`GET snapshot?after=<UUID>` returns up to 20 entries plus `next`, ordered by UUID, including purged deletion tombstones. Each page includes the ordered media manifest without downloading bytes or making one metadata request per entry. Android repeats the full paged snapshot on each sync. This intentionally avoids a timestamp high-water mark that can miss a late transaction. A change behind the current page is caught on the next full sync; this is a full snapshot protocol, not an incremental feed. Pending local records take precedence over pulls.

Native entry/media creation, confirmation, sealing and deletion reuse existing domain handlers. Stable entry and media UUIDs and ordered chunks make retries idempotent. Each media object is at most 25 MB. Native audio is 16 kHz mono PCM16 WAV checkpoints; the website's WAV-aware join strips repeated headers, while its existing MediaRecorder path retains the original bytes. Native recordings mark transcription/writing complete without generating either; manual text remains editable. Browser recording/transcription behavior is unchanged.

`PATCH entries/:id` requires `{baseVersion, title, body, tags}`. The additive `nativeVersion` trigger increments for title/body/tags/deletion changes from either client. Conditional updates reject concurrent changes with 409; identical desired-state retries are acknowledged after a lost response. Android retains a conflict copy with new stable identities. `DELETE entries/:id` requires `{baseVersion}` and tombstones before media cleanup. Cleanup/provider failures remain retryable. Local Trash retains downloaded originals; **Restore as new entry** uses a new entry/media identity because the server's original tombstone must never be revived. Media absent from the device cannot be restored after server deletion.

## Validation boundary

Automated request tests use mocked persistence. Separately, all four SQL migrations and tests/native-migration.sql passed against a temporary isolated PostgreSQL17 instance, including version conflicts, one-use authorization codes and rotation replay checks. The generated schema snapshot reports no remaining drift. They do not establish live PostgreSQL migration, Google consent, R2 transfer, Android app-link verification, Keystore behavior, background WorkManager execution or S24 recording behavior. See the Android repository's validation and device protocol for those acceptance gates.


Final checks on 2026-12-17: `npm run lint`, `npm run typecheck`, `npm test` (140 tests across18 files), and `npm run build` all passed. Android builds, nine JVM tests, lint and instrumentation compilation passed; instrumentation/S24/live integration were not executed. Both repositories retain uncommitted source changes for review.


## Browser authorization fix and presentation — 2026-12-17

The user reported “Invalid origin” after submitting the browser authorization form. The connect response used `Referrer-Policy: no-referrer`, which makes browser form POSTs send `Origin: null`. The confirmation GET now uses `same-origin`; the POST still requires the exact request origin, and null/missing/cross-origin values remain forbidden. Pages containing a single-use code retain `no-referrer` and `private, no-store`.

Connect, successful return, callback fallback and errors share a compact paper/green page with serif headings, subtle borders, responsive spacing, light/dark colors, visible keyboard focus and 48px controls. The return-to-app action is primary; the private single-use code and app-update instructions are under an expandable fallback. CSP allows only the hashed inline style and exact loading-enhancement script, blocks other scripts/framing, and limits forms to the same origin.

Validation: all 146 Vitest tests, lint, type checking and production build passed. An isolated local Chrome session reproduced `Origin: null` under the old policy and the expected origin under the fixed policy using a real form submission. Desktop (1200px) and phone (390px), including dark mode, had no horizontal overflow and controls above 48px; phone screenshots were inspected. This fixture used synthetic codes and no Google session or database. The fix is not deployed here; repeat the real S24 browser authorization after deploying these backend changes. No Android rebuild or database migration is needed for this fix.


## Authentication loading follow-up

- The Journal website’s Google server-action button shows Signing in… with a spinner, disables duplicate taps, and announces Opening Google sign-in… while pending. The missing-configuration guard remains intact.
- The browser Android authorization form shows Authorizing… with an inline spinner and status announcement, marks the form/button busy, and prevents duplicate submissions. Its native form POST remains usable without JavaScript; same-origin checks and PKCE are unchanged. Status is outside the busy form so assistive technology can announce it immediately.
- Return to Android shows Opening app…, retains an accessible status, and restores the action with fallback instructions if the browser remains open. Back/forward navigation restores controls. Reduced-motion users get static progress indicators and text.
- The exact enhancement script/style hashes are permitted by CSP; arbitrary inline scripts remain blocked. Pages with codes retain no-referrer and no-store.
- Shared implementation requirements are in [loading-states.md](loading-states.md), linked from design/development/index documents and the Android design system. Loaders, layout placeholders/skeletons and restrained shimmers are required when appropriate, with real empty/error/retry states and no fake account data.
- Validation: 148 tests pass, including Google pending/configuration guards and exact CSP script/style hashes; lint, type checking and production build pass. Isolated local Chrome checks passed for authorization progress/duplicate prevention, actual form Origin, back-navigation reset, return loading/fallback, reduced motion, and phone/desktop light/dark layout. A pending-state phone screenshot was inspected. No Google credentials or live account data were used. These source changes require backend deployment; the production Google flow was not exercised.

## Browser fallback Copy code — 2026-12-18

The Return to Journal page now offers **Copy code** beside the displayed code under **App didn’t open?**. A user click copies only the visible single-use authorization code through the Clipboard API. The control disables while pending and announces success without echoing the code. If the API is absent or denied, the code is selected/focused and manual-copy guidance is announced. Without JavaScript, the nonfunctional copy button stays hidden and the code remains selectable.

No authorization, expiry, PKCE, callback or database contract changed. Code pages keep `private, no-store`, `no-referrer`, and the exact computed script hash in CSP. No codes/credentials were logged. Validation: typecheck, lint and 22 focused native/copy tests passed, including clipboard success/missing/denied and CSP/privacy headers. Tests use synthetic codes only. This browser change is not deployed; it requires deployment of the Journal backend, not an Android APK update.
