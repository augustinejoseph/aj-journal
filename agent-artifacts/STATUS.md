# Project status

Last reviewed: **2026-12-14 (Asia/Kolkata)**.

## Summary

AJ Journal supports text, audio, and photo entries with private storage and owner-only API access. The interface now follows AJ Library's paper/green styling, with routed navigation, photo grids, and a floating new-entry composer. Production deployment, live-service integration, transcription accuracy, and physical-device acceptance remain unverified.

## Current interface

| Area             | Implementation                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Routes           | `/` → `/photos`; `/journal`, `/photos`, `/photos/calendar`, `/queue`, `/settings`                                     |
| Navigation       | Persistent authenticated shell; real links, selected-page state, collapsible sidebar and mobile drawer                |
| Photos           | All photos together or calendar-day cells; icon links, month navigation, responsive thumbnails, entry links           |
| Entry creation   | Floating + opens “New entry”; Text/Audio/Photos modes, shared date, optional titles; no inline home composer          |
| Copy             | Decorative headers, descriptions and footer removed; functional labels, status/error and recovery guidance retained   |
| Local demo       | Development-only `/demo` → `/demo/photos`; journal/calendar routes, six sample entries, three bundled landscape JPEGs |
| Sample image fix | Direct local image URLs bypass optimization; private media loading remains authenticated                              |
| Demo composer    | Temporary text/photo creation in component state, cleared on remount/refresh; no live uploads or recording            |

## Existing capabilities retained

- Verified Google owner access and same-origin mutation checks.
- IndexedDB recording chunks, continuous private uploads, interrupted-session recovery, and Retry all.
- Local multilingual Whisper Small q8 transcription with initialization fallback and model caching.
- Server-side OpenRouter writing, preserved source transcripts, editing/regeneration, search and date/tag filters.
- Private media byte caching, short-lived signed links, upload confirmation, tombstones, and retryable deletion cleanup.

## Verification evidence

Observed during the December interface work; these are historical results, not checks rerun for this documentation-only update.

| Check                 | Result                                                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`   | Pass                                                                                                                                      |
| `npm run lint`        | Pass, zero warnings                                                                                                                       |
| `npm test`            | 98 tests passed across 11 files                                                                                                           |
| `npm run build`       | Pass; section, API, and demo routes compiled                                                                                              |
| Local route requests  | Main sections returned 200; `/` redirected to `/photos`; demo redirect and section routes returned 200; unknown demo section returned 404 |
| Sample image requests | Both demo grids rendered six direct JPEG references; all three distinct images returned 200 with JPEG bytes                               |

Tests include access/route/processing/AI regressions, date handling, media cache, gallery URLs and samples, copy cleanup, and composer markup. Photo selection adds/removes previews and supports additional picks; the custom tag dropdown and sidebar account row are implemented. Native dialog interaction and browser layout were not visually verified. The final copy-only shortening of recording/settings guidance was formatted after the last full build; no behavior changed.

## Pending verification and limits

- Configure and verify Google, Neon, R2, OpenRouter, migrations, production OAuth, DNS, HTTPS, and bucket CORS against intended services.
- Test Malayalam/English accuracy, physical-device recording/playback, memory, interrupted uploads, browser suspension, concurrent retries, and live deletion.
- Complete keyboard/screen-reader, native-dialog open/close/focus restoration, drawer, and small-screen visual checks in `../VALIDATION.md`.
- Transcription needs an open app; full-recording decoding/playback can exhaust memory. Browser storage can be evicted, and un-emitted recording buffers cannot be recovered.
- Issued media URLs remain usable until expiry; recent uploads may need deletion retries after three minutes.
- Entries and gallery metadata load in the browser without pagination; large collections will need further work.
- Sample JPEGs are public assets; do not replace them with personal/private media.
- Auth.js remains beta; Vitest emits a non-failing config-loader notice. No fresh dependency/security audit was performed in this UI update.

See `../VALIDATION.md` for remaining external/device acceptance checks. Never infer production readiness from a successful local build.


## Authentication loading and UI requirements

Google sign-in, Android browser authorization, and return-to-app actions now provide contextual pending feedback; authorization prevents duplicate submission and resets on browser back/forward navigation. Return-to-app fallback recovers instead of claiming Android success. All new or changed UI must follow [loading-states.md](loading-states.md), including placeholders/skeletons/shimmers where appropriate, cached-data refresh, accessible/reduced-motion progress, and distinct empty/error/retry states. Source checks: 148 tests, lint, type checking and production build pass; isolated Chrome authorization loading/recovery checks pass. Production deployment/live Google acceptance remains pending for this follow-up.

## Android browser fallback copy — 2026-12-18

Implemented Copy code beside the private fallback authorization code, with pending/success announcements, manual selection on clipboard failure, and no-JavaScript fallback. Existing code expiry, PKCE, no-store/no-referrer and exact CSP hashes are preserved. Type checking, lint and 22 focused native/copy tests passed. No live codes or credentials were logged. Browser/device clipboard acceptance and backend deployment were not performed for this change.

The Android handoff now marks the requested Journal UI refinement complete and records signed-in reads/photo loading/device UI checks. Overall recording/recovery and full synchronization milestones remain open at their documented hardware/live acceptance gates.
