# Design direction

AJ Journal follows AJ Library's quiet green palette, paper surfaces, subtle borders, comfortable spacing, and restrained icon controls.

## Navigation and content

- Photos is the landing page. Keep icon-and-label links for Calendar and All photos; the selected view is reflected in its URL.
- Use a collapsible desktop sidebar and a phone drawer. Preserve keyboard focus indicators, accessible names, touch targets, and reduced-motion behavior.
- The header shows the current section. Omit “My Space”, decorative greetings, floral ornaments, taglines, repeated descriptions, and the promotional footer.
- Keep functional headings, form labels, empty states, error/status feedback, and information needed for recording, recovery, or data use. Saved journal text and sample stories are content, not UI copy to strip.
- Photo cards use a responsive square-thumbnail grid with entry titles and dates. Calendar cells group thumbnails by local entry day; phones scroll the seven-column calendar horizontally.

## New entry

- The fixed circular + button sits at the lower right with 28px desktop/20px phone offsets and safe-area spacing. Reserve enough content padding to avoid covering the last row.
- The native dialog is titled “New entry”, capped at 600px wide, with a compact bordered header, rounded paper surface, and a clear close icon.
- Text, Audio, and Photos use an icon-and-label segmented control with a visible selected state. Show only the relevant inputs; keep the shared date compact.
- Use short labels, consistent field spacing, a comfortable text area, and a right-aligned text save action. Audio keeps the record/stop control, timer, waveform, and concise keep-open guidance. Photos expose Camera and Choose photos, then optional text and save/cancel actions.
- Retain draft state and native focus/Escape behavior. Prevent dismissal during active recording or saving.

## Preview

`/demo/photos`, `/demo/photos/calendar`, and `/demo/journal` share presentation components with the live app. Sample JPEGs load directly from `/demo/*.jpg` without image optimization. The preview composer supports temporary text and photo entries with local previews; audio is disabled, and no private uploads occur.

## Composer and sidebar refinement

- Align the shared icon/label type picker and date in one toolbar; on phones, put the date label and field on a separate aligned row.
- Show selected-photo thumbnails, filename-based accessible remove actions, and Add photos. New selections append to the draft and preserve its text. Disable saving an empty photo selection, and release preview object URLs on removal/unmount.
- Start the journal toolbar directly below the header without the old composer gap; keep entry spacing and metadata compact.
- Replace native selects with the theme-aware disclosure dropdown: checked selection, outside-click/Escape dismissal, and focus restoration. Keep date inputs native.
- Place the signed-in name, email, avatar (initial fallback), and icon-only sign-out action at the bottom of the sidebar. The demo uses a labeled local account with an exit-preview link.


## Android authorization

Use the same paper/green palette, serif functional headings, restrained borders and comfortable spacing for the browser connect/return/error screens. Keep authorization scope and connection duration concise. Present one primary authorization/return action and a quiet cancel link. Hide manual code fallback under a disclosure. Support phone widths, system light/dark, visible keyboard focus and 48px controls; no decorative taglines.


## Required loading and feedback states

Follow [Loading, placeholders and feedback](loading-states.md) for all new or changed UI: real pending states, contextual loaders, layout-preserving placeholders/skeletons, restrained shimmers where useful, explicit empty/error/retry states, accessibility and reduced motion. Never substitute sample content for private data or hide usable cached content during refresh.
