# Development and maintenance

## Commands

| Command                    | Use                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------- |
| `npm ci`                   | Install exact locked dependencies                                                        |
| `npm run dev`              | Start local development                                                                  |
| `npm run lint`             | Check code using ESLint; warnings fail the command                                       |
| `npm run lint:fix`         | Apply safe ESLint fixes; remaining findings still fail                                   |
| `npm run format`           | Format the configured application/source paths with Prettier                             |
| `npm test`                 | Run Vitest regression tests                                                              |
| `npm run typecheck`        | Check TypeScript without emitting code                                                   |
| `npm run build`            | Produce a production Next.js build using webpack                                         |
| `npm run start`            | Serve the production build                                                               |
| `npm run --silent r2:cors` | Print CORS JSON from environment origins; redirect outside the repository for deployment |
| `npm run db:generate`      | Generate migrations from schema changes                                                  |
| `npm run db:migrate`       | Apply committed migrations to the configured database                                    |

Use Node 22.12+; Node 24 is recommended. Configure `.env` from `.env.sample` before exercising live services.

## Code map

- `app/page.tsx`: redirects `/` to `/photos`.
- `app/(journal)/layout.tsx`: owner authentication, Google login, and persistent diary shell.
- `app/(journal)/{journal,photos,queue,settings}/`: section routes; `photos/calendar/` selects the calendar grid.
- `app/demo/[[...section]]/page.tsx`: development-only sample routes; unknown sections return 404.
- `app/api/auth/[...nextauth]/route.ts`: Auth.js handlers.
- `app/api/[...path]/route.ts`: authenticated diary, processing, settings, and media API.
- `components/diary.tsx`: diary views, recording lifecycle, editing and queue controls.
- `components/entry-composer.tsx`: floating add button and native new-entry dialog.
- `components/photo-gallery.tsx`: calendar/all-photo views, shared with the demo.
- `components/private-photo.tsx`: authorized, lazy-loaded private thumbnails.
- `components/journal-demo.tsx`, `public/demo/`: sample journal and bundled JPEGs.
- `components/calendar.tsx`, `components/entry-card.tsx`: reusable journal presentation.
- `components/ui/`: local UI primitives.
- `lib/`: database, storage, access, AI, local persistence, API client, processing and transcription adapters.
- `worker/transcribe.ts`: local speech recognition worker.
- `drizzle/`: committed migrations and schema snapshots.
- `tests/`: owner/access, route, AI, processing, dates, media cache, photo gallery, and composer regressions.

## Lint policy

`eslint.config.mjs` uses Next.js Core Web Vitals and TypeScript recommendations. Generated Next.js output, generated environment types, dependency files, and Drizzle snapshots are ignored. Fix findings in source; use narrow, explained exceptions only where application behavior requires one. Do not disable whole rule groups to obtain a passing result.

Formatting, linting, type checking, tests, and production builds answer different questions. Run checks appropriate to each change. Integration and physical-device coverage remains documented in `VALIDATION.md`.

## Handoff maintenance

Update `STATUS.md` with commands actually run and the observed results. Update stack/workflow/deployment documents when their behavior changes. Preserve owner-only access, source transcripts, stable chunk identities, processing leases, and deletion tombstones when replacing modules. Do not commit `.env`, private samples, or model downloads.

## Local sample preview

Run `npm run dev` and open `http://localhost:3000/demo`. It redirects to `/demo/photos`; `/demo/photos/calendar` and `/demo/journal` are also available. No login or live-service setup is needed for sample pages. The route returns 404 outside development mode. Sample text/photo entries created with + are held in component state and disappear when the page remounts or refreshes.

Sample JPEGs are bundled under `public/demo/` (three Unsplash landscapes, reused across six entries). They load directly with unoptimized Next.js Image; avoid reintroducing an image-optimizer dependency for this preview. Tests assert direct URLs, six thumbnails, calendar links, and absence of decorative copy. Private journal photos retain their authenticated media-cache path.

For route changes, regenerate Next.js types with `npx next typegen`. Removed routes can leave stale generated validators under `.next/dev/types`; regenerate or clear generated types if TypeScript still references deleted pages. Follow the installed Next.js documentation and `AGENTS.md` before changing routing APIs.


## Required loading and feedback states

Follow [Loading, placeholders and feedback](loading-states.md) for all new or changed UI: real pending states, contextual loaders, layout-preserving placeholders/skeletons, restrained shimmers where useful, explicit empty/error/retry states, accessibility and reduced motion. Never substitute sample content for private data or hide usable cached content during refresh.
