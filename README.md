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

- **test** — typecheck, lint and tests, on every push and pull request to `main`.
- **deploy** — web export published to GitHub Pages, only on push to `main` and only after
  **test** passes. Pull requests never deploy.

Pages must be enabled once: Settings → Pages → Source: **GitHub Actions**.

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
  answer wins). `app/confidentialite.tsx` lists what is stored: keep it true when this changes.

## Folders

| Folder            | Purpose                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`            | Routes (Expo Router). Every file is a screen; `_layout.tsx` defines the navigator; `+html.tsx` is the web HTML shell (manifest link). Keep non-screen code out of here. |
| `src/components/` | Reusable UI components (e.g. `PrimaryButton`).                                                                                                                          |
| `src/lib/`        | Plain TypeScript logic and helpers with no UI: config, scheduling, storage wrappers, etc.                                                                               |
| `src/data/`       | Static content and data definitions (subjects, decks, question sets) and their types.                                                                                   |
| `src/theme/`      | Design tokens: colors, spacing, typography.                                                                                                                             |
| `public/`         | Files copied as-is into the web build: PWA `manifest.json` and its icons.                                                                                               |
| `assets/`         | Native app icons, splash and favicon.                                                                                                                                   |
| `__tests__/`      | Jest tests.                                                                                                                                                             |
| `testUtils/`      | Test helpers (an in-memory fake of the Supabase client).                                                                                                                |
| `supabase/`       | Supabase CLI project: `migrations/` (schema, RLS) and the local-only `config.jsonc`.                                                                                    |

## Renaming

The slug `prepa-revision` appears in `package.json`, `app.json` (`slug`, `scheme`). The display name appears in
`app.json`, `public/manifest.json` and `src/lib/appConfig.ts`.
