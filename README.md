# prepa-revision

Revision app for French prépa students: short sessions, on a phone and in a web browser.
The product spec lives in [PRODUCT.md](PRODUCT.md). The name "Prépa Révision" is a placeholder.

Stack: Expo (React Native) + TypeScript, Expo Router, React Native Web.

**Live (web PWA):** https://phirou.github.io/prepa-revision — see [CI / deploy](#ci--deploy).

The web build is served under `/prepa-revision` (`experiments.baseUrl` in `app.json`), so use
relative or base-aware paths for anything in `public/`.

## Install

Requires Node 22+ and npm.

```bash
npm install
```

## Run on web

```bash
npm run web
```

Then open the URL printed in the terminal (usually http://localhost:8081).

To build the static web version (output in `dist/`, includes the PWA manifest):

```bash
npm run export:web
```

## Run on a phone (Expo Go)

1. Install **Expo Go** from the App Store or Google Play.
2. Start the dev server:

   ```bash
   npm start
   ```

3. Scan the QR code: with the Camera app on iPhone, or from inside Expo Go on Android.
   The phone and the computer must be on the same Wi-Fi network (otherwise try `npx expo start --tunnel`).

## Checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint + Prettier check
npm test            # Jest + Testing Library
```

`npm run format` rewrites files with Prettier.

## CI / deploy

One workflow, `.github/workflows/ci.yml`, with two jobs:

- **test** — library content check, typecheck, lint and tests, on every push and pull
  request to `main`.
- **deploy** — web export published to GitHub Pages, only on push to `main` and only after
  **test** passes. Pull requests never deploy.

Pages must be enabled once: Settings → Pages → Source: **GitHub Actions**.

## Design

The design system (tokens, light and dark themes, shared components, how to add a screen) is
described in [DESIGN.md](DESIGN.md). Screens never hard-code a color or a font: they read
`src/theme`.

## Game layer

XP, levels, streak, chapter mastery and badges are all computed from one small local log
(one entry per day: answers, correct answers) and from the Leitner boxes. The rules are pure
functions in `src/lib/progress.ts`; the level curve is the single function `xpToNextLevel`.
Nothing derived is stored, so the rules can be tuned without migrating data.

## Content

Everything the app teaches is a file in `content/`, written and checked by hand:

- `content/catalog.json`: the filières (MPSI, MP), the matières and the chapters. The single
  source of truth; a chapter id is `<filière>.<matière>.<slug>`, and an MP student also
  revises the MPSI chapters.
- `content/questions/<chapter-id>.json`: the questions of a chapter (QCM and questions de
  cours), `verified` per question.
- `content/fiches/*.md` (Markdown + LaTeX) and `content/animations/*.html` + `.meta.json`:
  the Bibliothèque tab.

The workflow, in French: [CONTENT.md](CONTENT.md).

```bash
npm run content:import                 # copies the drafts of _brouillons/ (git-ignored) into content/, as drafts
npm run content:status                 # verified / draft counts per matière and chapter
npm run content:verify -- <id>         # marks one question, fiche or animation as verified
npm run content:verify -- --chapter <chapter-id>   # a whole chapter, after a y/N question
npm run content:check                  # catalogue, front-matter, questions, licences, LaTeX, external URLs
npm run content:new -- fiche "Titre"   # or: animation "Titre"
npm run content:build                  # writes the index the app imports (runs before start/web/typecheck)
```

- Production serves verified content only: `npm run export:web` builds the index with
  `--production`, which leaves every draft (fiche, animation, question) out of the bundle.
  With no verified question, the app shows "Le contenu arrive bientôt".
- In development, drafts are shown with a "Brouillon" badge, and Compte links to the
  Relecture screen (`app/relecture.tsx`, development only): every draft question of a chapter
  with its answer, its targeted errors and its explanation.
- The dev placeholders (`src/data/sampleChapters.ts`, `sampleQuestions.ts`) are loaded in
  development and tests only, and only stand in while `content/questions/` is empty.

- `content:build` writes `src/data/library.generated.ts` (fiches and questions pre-rendered
  to HTML, LaTeX to KaTeX HTML plus hidden MathML, and KaTeX's layout CSS), copies the animation pages to
  `public/content/animations/` and KaTeX's woff2 fonts to `public/katex/fonts/` (self-hosted,
  no CDN). All are generated and git-ignored; `npm install` builds them once (postinstall).
- Web URLs for served files (animation pages, math fonts) go through `sitePath` in
  `src/lib/webBase.ts`: the base path is read at runtime, because `npm run web` serves at the
  root while the build is configured for `/prepa-revision`.
- An item or a question is shown only if it is `verified: true` with `verified_by` and
  `verified_at`.
  Drafts are visible in development with a "Brouillon" badge; the deploy job builds with
  `--production`, which leaves them out of the bundle and of the site.
- Animations are untrusted: an `iframe` with `sandbox="allow-scripts"` only, and a
  Content-Security-Policy written into each page (scripts from cdnjs.cloudflare.com and
  cdn.jsdelivr.net only).
- Tests never read `content/`: Jest maps the generated index to `testUtils/libraryFixture.ts`.
- Native: fiches and animations are web-only for now. `src/components/FicheBody.tsx` and
  `AnimationFrame.tsx` explain how to add a WebView version.

## Supabase (optional backend)

Supabase adds three things: optional accounts (email + password), sync of the revision
progress between devices, and the "Signaler une erreur" reports. The app works fully without
it: with no keys, the account UI is hidden and reports wait on the device.

- **Keys:** copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Both are public (they ship in the web bundle); access is
  enforced by row-level security. Never use the `service_role` key in this repository.
- **Deploy:** the `deploy` job reads the same two names from the repository **variables**
  (Settings → Secrets and variables → Actions → Variables). The `test` job needs no keys.
- **Database:** the schema, RLS policies and the `delete_my_account` function live in
  `supabase/migrations/`. Apply them with `npx supabase link` then `npx supabase db push`.
- **Auth settings (dashboard):** Site URL `https://phirou.github.io/prepa-revision`, and the
  redirect URLs `https://phirou.github.io/prepa-revision/**` (plus `http://localhost:8081/**`
  for local work); minimum password length 8.
- **Offline-first:** every answer is saved on the device first (`src/lib/reviewStore.ts`),
  then synced (`src/lib/sync.ts`, rules in `src/lib/syncCore.ts`: per question, the latest
  answer wins; for the activity log, per day, the larger counts win).
  `app/confidentialite.tsx` lists what is stored: keep it true when this changes.

## Folders

| Folder            | Purpose                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`            | Routes (Expo Router). Every file is a screen; `(tabs)/` holds the four tab screens; `_layout.tsx` defines the navigator; `+html.tsx` is the web HTML shell (manifest link). Keep non-screen code out of here. |
| `src/components/` | Reusable UI components (e.g. `PrimaryButton`).                                                                                                                                                                |
| `src/lib/`        | Plain TypeScript logic and helpers with no UI: config, scheduling, storage wrappers, etc.                                                                                                                     |
| `src/data/`       | Static content and data definitions (subjects, decks, question sets) and their types.                                                                                                                         |
| `src/theme/`      | Design tokens (light and dark palettes, type, spacing, radius) and the theme hook. See DESIGN.md.                                                                                                             |
| `public/`         | Files copied as-is into the web build: PWA `manifest.json` and its icons. `public/content/` is generated by `content:build`.                                                                                  |
| `content/`        | The catalogue, questions, fiches and animations (see CONTENT.md).                                                                                                                                             |
| `scripts/`        | Node scripts: `content/` holds the `content:*` commands.                                                                                                                                                      |
| `assets/`         | Native app icons, splash and favicon.                                                                                                                                                                         |
| `__tests__/`      | Jest tests.                                                                                                                                                                                                   |
| `testUtils/`      | Test helpers (an in-memory fake of the Supabase client).                                                                                                                                                      |
| `supabase/`       | Supabase CLI project: `migrations/` (schema, RLS) and the local-only `config.jsonc`.                                                                                                                          |

## Renaming

The slug `prepa-revision` appears in `package.json`, `app.json` (`slug`, `scheme`). The display name appears in
`app.json`, `public/manifest.json` and `src/lib/appConfig.ts`.
