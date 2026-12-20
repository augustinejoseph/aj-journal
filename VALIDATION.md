# Release acceptance checks

Automated tests are run with `npm test`. The following need configured services and physical devices; they are not claimed as passed.

- Sign in as the configured verified Google email; verify other accounts are denied. Sign out and verify entries, settings, transcript, generation, media signing, media confirmation, seal and delete return 401.
- Record representative Malayalam, English and code-switched speech. Compare every transcript detail with audio, then verify the English rewrite preserves names, uncertainty, and all facts. Include silence and background noise. Record device, model, memory failures and elapsed transcription time.
- On iPhone Safari, Android Chrome and desktop: start/stop, play complete audio, attach/view photos, edit text/tags, regenerate, search all text fields, filter dates/tags and navigate calendar months.
- Record for an hour and beyond. Disable network, restore network, close/reopen tab, lock device and switch apps. Verify local/cloud status and that recovery preserves the ordered saved chunks. Test storage quota failure. Never assume suspended mobile tabs keep recording.
- Interrupt each upload before/after PUT and before confirmation. Repeated Retry all must reuse existing entries/chunks. Retry from another tab/device while processing; ensure only one generated result is committed.
- Interrupt model download; retry with cache. Test WebGPU and WASM. Trigger memory failure and retry the same cloud audio on desktop without duplicating an entry.
- Force OpenRouter 429/500/timeout and malformed JSON. Existing transcript/text must survive. Retry after a stale lease expires. Regeneration must preserve the original transcript.
- Delete during upload/generation, repeat DELETE after upload URLs expire, and inspect R2 to confirm associated objects are gone. Simulate R2 delete failure and verify cleanup remains visible/retryable.
- Keyboard-only: all buttons and fields have visible focus, recorder usable via Enter/Space, modal has focus containment and Escape dismissal, closing restores focus. Verify screen reader status/error announcements and 320 px layout.
- Check production OAuth callback, HTTPS, exact R2 CORS origin, private bucket status, deployment secret configuration, and domain routing.

## Tags

- Apply `0004_journal_tags` in a test environment before using the updated web/Android clients.
- Create a multiword tag on web and sync Android; create one offline on Android, reconnect/sync, and verify it appears on web. Repeat with the web offline, including saving/retrying a tagged text or photo entry.
- Verify the dropdown starts with **+ New tag**, offers existing tags on open, tolerates a misspelling, and ranks tags mentioned in the current title/body. A case-only duplicate must reuse the existing tag.
- Remove a tag from every entry and delete its last entry; verify the tag remains available after reload and on the other device. Verify selected tags and Malayalam tag names survive editing and sync.
- Verify keyboard navigation (arrows, Enter, Escape) in the web dropdown and that Escape closes the dropdown before the entry dialog.

## Photo order, viewing, and filtering

- Apply `0005_photo_order` before rolling out the updated clients. `tests/photo-order-migration.sql` checks reorder versioning in an isolated database after migrations 0000–0005.
- Reorder existing photos and a newly selected photo together on Android; save offline, reconnect, and verify web uses the same first photo as the card cover. Reorder on web and verify Android after sync.
- Open an existing Android entry, enter Edit, then close without changes. Its draft flag and pending mutation must remain unchanged. Repeat for an existing draft and verify Save can publish it without further edits.
- Pinch a full-screen photo, pan while zoomed, then double-tap to reset. At normal scale, swiping still changes photos. Test browser pinch/pan and the Reset zoom button on mobile Safari and Chrome.
- Select a tag alongside a text/date filter; only exact tag assignments should match, and All tags must clear the filter. Unused catalogue tags should produce an empty result, not disappear from the catalogue.

- Compact toolbar: verify only filter/reset icons appear by default, the tag popup opens on tap, reset clears tag/date/search, and home status indicators appear beside the filter without moving header Search/Sync/Apps.
- Photo drag: hold a photo on Android, move it across another photo and release; verify the order and cover. Test edge scrolling for a long strip. On web, use the drag handle with mouse and touch; verify earlier/later buttons remain usable with a keyboard.
