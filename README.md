# GyanSetu

GyanSetu is an accessible, audio-first exam-preparation app focused on SSC
CGL, CHSL, and MTS. The React frontend supports guest use; accounts enable
server-synced progress and the GyanSarthi study helper.

## Features

- SSC quizzes for Quant, Reasoning, English, General Awareness, and Mix, with
  25-question attempts and score summaries.
- Keyboard, screen-reader, speech-command, and read-aloud support, including
  English and Hindi.
- Device-stored guest progress, study activity, analytics, profile settings,
  notes, and externally linked video playlists.
- Optional registration and login with per-account quiz and study progress.
- GyanSarthi answers short SSC-preparation questions in English or Hindi.
  It requires login, has a daily per-user quota, and is rate-limited.
- UPSC and Banking are marked as coming soon. Empty notes subjects are also
  marked as coming soon; no exam content is invented.

## Architecture

```text
client/       React + Vite frontend, features, accessible UI, and API client
server/       Express API, validation, auth, services, and PostgreSQL access
shared/       Shared and legacy types/schemas
content/      Supplied question banks and user-provided notes
migrations/   Committed Drizzle PostgreSQL migrations
tests/        API, auth, quota, schema, quiz, accessibility-command, and stats tests
```

The browser calls same-origin `/api` URLs. Vercel rewrites those requests to
the Render Express service. PostgreSQL stores accounts, questions, attempts,
answers, study activity, settings, refresh-token records, and GyanSarthi usage
counts. Guest progress remains on the device. Express trusts only Render's
single ingress proxy hop for IP-based API rate limits. Vercel's `/api` rewrite
disables response caching so authenticated responses stay private.

## Requirements and local setup

- Node.js 26.15.1 and npm
- PostgreSQL
- A modern browser; Chrome or Edge is recommended for Web Speech API support

```powershell
npm ci
Copy-Item .env.example .env
```

Set the required values in the local `.env` without committing or sharing it:

- `DATABASE_URL`: PostgreSQL connection string.
- `JWT_SECRET`: a strong, randomly generated secret.
- `GEMINI_API_KEY`: Google Gemini key, server-side only.
- `CORS_ORIGIN`: comma-separated allowed frontend origins, without paths.

To run the client and API, use separate terminals:

```powershell
npm run dev
npm run dev:server
```

The Vite development server proxies `/api` to `http://localhost:5000`. The
server reads `PORT` (defaults to `5000`) and listens on `0.0.0.0`. Its health
endpoint is `http://localhost:5000/api/health`.

## Environment variables

| Variable                 | Used by                               | Notes                                              |
| ------------------------ | ------------------------------------- | -------------------------------------------------- |
| `DATABASE_URL`           | Render API / local API and DB scripts | PostgreSQL URL; keep private.                      |
| `JWT_SECRET`             | Render API / local API                | Strong random secret; keep private.                |
| `GEMINI_API_KEY`         | Render API / local API                | Server-side only; never use a `VITE_` name.        |
| `GEMINI_MODEL`           | Render API / local API                | Defaults to `gemini-3.5-flash-lite`.               |
| `GYANSARTHI_DAILY_LIMIT` | Render API / local API                | Defaults to `10`; positive integer.                |
| `CORS_ORIGIN`            | Render API / local API                | Exact frontend origins, comma-separated.           |
| `PORT`                   | Render / local API                    | Render supplies it; local default is `5000`.       |
| `NODE_ENV`               | Render / local API                    | Set to `production` on Render.                     |
| `NODE_VERSION`           | Render                                | Set to `26.15.1` in the Blueprint.                 |
| `VITE_API_URL`           | Frontend, optional                    | Leave unset for the Vercel same-origin rewrite.    |
| `REPL_ID`                | Local Replit tooling                  | Optional; enables Replit-only development plugins. |

`.env.example` lists variable names only. Do not commit `.env`, credentials,
`node_modules/`, or `dist/`.

## Database setup

The API and scripts load `.env` when present. Review migration SQL before
applying migrations. For a new database:

```powershell
npm run db:migrate
npm run db:seed
```

The seed upserts the supplied question banks by ID, preserves the `reviewed`
flag, and is safe to run repeatedly. It does not delete quiz attempts. The
database migration is a separate, deliberate step; do not run it against a
production database until its target URL and SQL have been reviewed.

## GyanSarthi and privacy

GyanSarthi uses the Google Gemini REST API with the default
`gemini-3.5-flash-lite` model. The provider key is read only by the server and
is sent in the provider request header. Questions and answers are not stored or
logged by GyanSetu; only daily per-user usage counts are stored in PostgreSQL.
Failed or timed-out provider requests release their reserved quota.

AI answers can be wrong. Users are told not to share personal information.
Google's Gemini free-tier terms may allow prompts to be used to improve Google
products; review the current provider terms before production use.

## Checks and builds

```powershell
npm run lint
npm run format:check
npm run check
npm test
npm run build
npm run build:server
```

`npm run build` creates the static frontend at `dist/public`.
`npm run build:server` creates the API bundle at `dist/index.js`.

## Deployment

### Render API

1. Create a Render Web Service from this repository's `render.yaml` Blueprint.
   The service uses Node 26.15.1, builds with
   `npm ci --include=dev && npm run build:server`, starts with `npm start`, and
   checks `/api/health`.
2. Set `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, and `CORS_ORIGIN` in
   Render's environment settings. The Blueprint prompts for these values;
   never place secret values in the YAML or source control. Set `CORS_ORIGIN`
   to the exact Vercel production origin after it is known.
3. Keep `GEMINI_MODEL=gemini-3.5-flash-lite` and
   `GYANSARTHI_DAILY_LIMIT=10` unless you intentionally change them.
   Render supplies `PORT`; the server binds to `0.0.0.0`.
4. For a new production database, run the reviewed migrations before using the
   API, then seed the supplied question banks. Do not run migration commands
   until you have verified they target the intended production database.
5. Verify `https://<render-service>.onrender.com/api/health` responds with a
   successful status.

### Vercel frontend

1. Replace the placeholder host in `vercel.json`:
   `replace-with-render-service.onrender.com` with the exact Render service
   hostname. The `/api/:path*` rewrite must remain before the SPA rewrite.
2. Import the repository in Vercel with the repository root as the project
   root. Use the Vite preset, `npm ci`, build command `npm run build:client`,
   and output directory `dist/public`.
3. Use Node.js 26.x for the Vercel build. Leave `VITE_API_URL` unset so the
   browser uses the same-origin rewrite.
4. After the Vercel production origin is known, set Render's `CORS_ORIGIN` to
   that exact origin and redeploy the API.
5. Test direct frontend routes, account registration/login/logout, progress
   sync, `/api/health`, and an authenticated English and Hindi GyanSarthi
   request. Confirm guest requests receive the sign-in message.

Do not push or deploy this branch until you explicitly approve it. Vercel
deploys from its connected Git branch; Render Blueprint services also deploy
from their connected repository branch.

## AI tools used

The application AI feature uses Google Gemini through the server-side REST
provider described above. It does not call an AI provider directly from the
browser. No Vercel AI SDK or OpenAI client is used by this integration.

## Content requiring review

The existing Exam Guide contains SSC dates labeled 2024. They are outdated and
have not been replaced with new dates. Please provide current, verified
schedule content before relying on that screen.
