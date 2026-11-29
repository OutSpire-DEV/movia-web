# MOVIA

React + Vite + Tailwind CSS web app and PWA.

## Development Server

Run `pnpm dev` to start Vite. It uses `$PORT` when set and defaults to 5173.
Vite applies source changes through hot reload.

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Application composition: selects pages and wires navigation and capture callbacks
- `src/pages/` - Screen components and their private UI; Home, Explore, ChallengesPage, and LibraryPage keep their cards/lists alongside each screen; BenefitsPage contains the mileage and membership notices
- `src/components/` - Shared UI, creator forms in `creator/`, and MY collections/settings in `my/`
- `src/features/capture/` - Capture model, explicit UI contracts, camera/recorder/reference-media/draft/submission/export hooks, and step UI; public entrypoint is `index.ts`
- `src/features/capture/media/` - Recording limits/codecs, Canvas/Web Audio video composition, downloads, and file sharing
- `src/features/capture/ui/CaptureFlow.tsx` - Capture flow and independent challenge-ID lookup for draft resumption; import through the feature's `index.ts`
- `src/features/capture/model.ts` - Capture state transitions, frame modes, recording/draft types, and explicit UI contracts
- `src/hooks/useCatalogQueries.ts` - Independent API queries, cursor feeds, and explicit invalidation
- `src/hooks/useObjectUrl.ts` - Commit-time Blob URL allocation and subscription cleanup shared by capture and library previews
- `src/hooks/` - Navigation, creator state, and resource subscriptions; screen-only search state stays in its page
- `src/state/` - API resources, persistent viewer activity/preferences, light/dark theme, and PWA install/update state
- `src/pwa/service-worker.js` - Service worker source; build injects version and app-shell cache list
- `src/services/resource.ts` - Shared request snapshots, cancellation, caching, and invalidation without an external query library
- `src/services/catalogResources.ts` - Typed resources keyed by normalized query/cursor or challenge ID
- `src/services/api.ts` - Runtime API adapter; currently backed by `src/services/mock.ts`; exports the separately configured backend client factory
- `src/services/apiClient/` - `endpoints.ts` holds JSON endpoint functions; `uploads.ts` handles binary transport and `cameraSubmission.ts` coordinates upload/composition/publishing; `index.ts` composes `createApiClient`; not yet wired into runtime screens
- `src/services/http.ts` - Shared HTTP client, response envelope/error/auth handling, and cursor validation
- `src/types/catalog.ts`, `user.ts`, `media.ts` - Server catalog, account/notification, and upload/composition/render contracts; keep their IDs and stacked-alpha media separate from legacy mock models in `types/index.ts`
- `src/types/http.ts` - Shared cursor query/page and response envelope contracts
- `src/storage/drafts.ts` - IndexedDB video drafts and metadata
- `src/data/mockData.ts` - Seed catalog used by the mock API; static photos and flags live in `src/data/assets.ts`
- `src/types/` - Shared domain, navigation, and API types; capture/draft contracts live in `src/features/capture/model.ts`
- `src/test/` - User-facing integration tests and media test doubles
- `e2e/` - Playwright desktop/mobile user/media flows and separate production PWA checks
- `docs/implementation-status.md` - Current implementation versus service feature definition; distinguishes working UI, partial features, demos, and missing features
- `docs/` - API proposals, current service rules, acceptance checklist, and PWA behavior
- `scripts/pwa-plugin.ts` - Generates the production service worker from the build and public assets
- `public/` - Web App Manifest and installation icons
- `src/index.css` - CSS entrypoint: font, Tailwind CSS v4, and ordered stylesheet imports
- `src/styles/` - Base, shared UI, page, capture, creator, and motion styles; see its `README.md` before changing import order
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Project dependencies and the Vite build, development, preview, and formatting scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and the MOVIA PWA plugin plus the `@` alias for `src`
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Dependencies

- Runtime: React 19 and React DOM 19
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5 (`^5.7.0` in `package.json`), and `@vitejs/plugin-react`; see `pnpm-lock.yaml` for resolved versions
- Formatting: oxfmt; `.oxfmtrc.json` sorts import declarations while preserving the relative order of side-effect imports
- Linting: oxlint via `pnpm lint`; `.oxlintrc.json` enables correctness, TypeScript, React, explicit button types, and named-import sorting rules; `scripts/lint-rules.mjs` sorts named exports and consecutive re-exports

Run `pnpm lint`, `pnpm format:check`, and `pnpm typecheck` when validating changes. `pnpm lint:fix` applies lint fixes followed by formatting and import sorting. Use stable imported functions or `useCallback` with explicit dependencies as `useApiResource` loaders.

Native `<button>` elements must declare their type. Use `type="button"` for UI actions and explicit `type="submit"` or `type="reset"` for the corresponding form behavior; `react/button-has-type` enforces this in `pnpm lint`.

Use stable item IDs or unique data fields as React list keys. `react/no-array-index-key` rejects array-index keys in `pnpm lint`.

Run `pnpm test` for unit/integration coverage, `pnpm test:e2e` for user/media browser flows, and `pnpm test:pwa` for production PWA checks. The PWA command builds before starting its preview server. See `TESTING.md` for test inventory and device limitations.

## Current Implementation Boundaries

New viewers default to India and English; keep existing saved country/language choices. MY edits only nickname/bio/country/photo, matching the server profile contract, in the current local viewer model. Profile photos allow JPEG/PNG/WebP up to 5 MiB. Server profile country uses ISO alpha-2 (`IN`) while legacy viewer preferences use country labels. English/India number formatting uses en-IN and dates use the device timezone.

Language is device-only under `movia.language.v1`; never put it in ViewerData, activity/profile save requests, or the activity cache. Migrate legacy cache language without overriding an existing dedicated language value. The backend client's updateMyProfile uploads AVATAR bytes before PATCHing only nickname/bio/country/avatarKey; runtime screens remain local until auth is connected.

Runtime ApiClient implementations must declare `submissionTarget`. New recordings start private; restored draft visibility stays unchanged. Server-target submissions require consent for the current original Blob, with a hook guard as well as UI validation. Device-target previews state that no video is uploaded. These controls do not enable backend authentication or replace the pending production retention/deletion policy.

The app is a web/PWA prototype using a local mock API. Social login and Fan/Creator switching are demo navigation; real authentication, approved Creator roles, admin workflows, video uploads, and payments are not connected. A configurable backend HTTP client is prepared, but runtime screens still use the mock. Country/difficulty/genre catalog filters, post approval review, and mileage/reward features are excluded or unsupported.

Capture supports OVERLAY and SOLO only. It automatically loads a selected frame's optional `videoUrl`, with challenge step demos as mock fallbacks, and supports user-selected guide/music files for device previews. Submission always uses the original camera Blob plus the selected frame ID and mode, never a browser preview export. The backend client's `submitCameraVideo` uploads OVERLAY originals as CAMERA_RAW, waits for server composition, and publishes the resulting videoKey; SOLO uploads the unchanged original as POST_VIDEO and publishes it directly. Runtime screens still use the mock adapter until real authentication and server frame IDs are connected. Originals, reference media, and device previews remain in IndexedDB after submission; legacy DUO drafts normalize to OVERLAY, and submitted originals start a new draft ID when edited again.

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put custom styles in the matching file under `src/styles/`. Global defaults and tokens live in `src/styles/base.css`; keep Tailwind theme directives and stylesheet imports in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so font loading belongs in `src/index.css`. Keep CSS `@import` statements first. Font-family defaults live in `src/styles/base.css`. Stylesheets are loaded centrally in their existing cascade order; do not add page-level CSS imports or reorder the entrypoint imports casually.

Tailwind emits utility classes in `@layer utilities`, and CSS outside any cascade layer overrides every layer regardless of specificity. Put global element styles, such as resets and defaults for `body`, headings, `button`, or `input`, inside `@layer base { ... }` so utility classes on those elements still apply. Tailwind's Preflight already applies `box-sizing: border-box`, removes default margins, and sets `font: inherit` on form controls, so do not repeat those rules.
