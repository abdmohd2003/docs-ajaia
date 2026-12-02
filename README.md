# Folio

A small collaborative document application for a take-home assessment. Create and rename documents, write with rich text, import text files, and invite another demo user to edit.

**This is a demo identity system, not secure authentication.** Anyone can select any seeded user. Backend access rules are enforced relative to that selected identity; the header can be impersonated. Use sample content only.

## Stack

- React 19 + TypeScript + Vite; Tiptap 3 with a shared editor schema.
- Node.js + Express 5 + TypeScript.
- PostgreSQL using `pg`, parameterized SQL, and a small idempotent schema initializer.
- Vercel static frontend + one Node Function; hosted PostgreSQL on Neon.

## Local setup

Prerequisites: Node.js 22 or later, npm, Git, and Docker Desktop running (or an existing PostgreSQL database).

```bash
cd /Users/abdullahmohammed/Developer/ajaija/docs
npm ci
cp .env.example .env
# Start Docker Desktop before this command.
docker compose up -d --wait
npm run db:init
npm run db:seed
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to http://127.0.0.1:3001. Both run from one command. If the folder was freshly cloned elsewhere, change into the clone instead. Port 5173 must be free; if API port 3001 changes, also update the Vite proxy.

If Docker is unavailable, create a PostgreSQL database with your preferred local installation or follow [DEPLOYMENT.md](DEPLOYMENT.md) to create Neon Free. Put its connection URL in `.env`, then run the initialization, seed, and dev commands. Do not start Docker for the Neon option.

The Docker volume retains data across container restarts. `docker compose down` preserves it; `docker compose down -v` deletes it. There is no document storage in localStorage or process memory. Stopping and starting the API does not clear PostgreSQL.

## Environment variables

Copy `.env.example`; `.env` files are ignored by Git.

| Variable            | Purpose                                                                                                                                                                |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Required server-only PostgreSQL URL. Use Neon's pooled URL with its TLS parameters for Vercel.                                                                         |
| `PORT`              | Standalone API port; default `3001`. Vercel manages the HTTP listener and does not use this.                                                                           |
| `FRONTEND_ORIGIN`   | Allowed frontend origin, including scheme and no trailing slash. Local value: `http://localhost:5173`. On Vercel, use `https://YOUR-PROJECT.vercel.app`.               |
| `VITE_API_URL`      | Public, build-time frontend API base. Default `/api` works locally and on the single-project Vercel deployment. A separate API can use `https://your-api.example/api`. |
| `TEST_DATABASE_URL` | Separate disposable PostgreSQL database for integration tests. Never use the app/production database. Not needed on Vercel.                                            |
| `NODE_ENV`          | Set to `production` only for the standalone production server. Vercel supplies its runtime environment.                                                                |

Only variables prefixed `VITE_` are exposed to the frontend. **Never put database credentials in a `VITE_` variable.** The serverless entry falls back to Vercel's system production URL for CORS when an explicit origin is absent; set `FRONTEND_ORIGIN` explicitly after confirming your assigned URL. CORS is not authentication.

## Try the complete workflow

1. Start as **Maya Patel**. Open the seeded welcome document or create a new document.
2. Change the title and use bold, italic, underline, headings, and lists. Click **Save changes**. Confirm **All changes saved**.
3. Refresh, reopen the document, and verify formatting. The app starts with Maya selected after refresh.
4. As the owner, click **Share**, choose **Alex Chen**, and click **Share** in the dialog.
5. Close the dialog, select Alex from **Demo user**, and open **Shared with you**. Open the document, edit, and save. Alex has no Share button and the API rejects attempts to grant access.
6. Switch back to Maya and reopen to see Alex's saved edit.
7. Switch to **Jordan Lee**, who has no access unless explicitly invited. The document does not appear; its API route returns 404 for Jordan.
8. Import `examples/team-notes.md` from the dashboard. The Markdown source appears as editable text, not rendered Markdown.

Saving is explicit. The editor keeps the current draft after a failed save and prompts before switching users or documents with unsaved changes. Browser refresh/close prompts depend on browser behavior; there is no draft recovery after a crash or forced close. The editor and navigation are temporarily disabled during a save.

## Imports and limits

- `.txt` and `.md`, UTF-8, non-empty, up to **1 MiB (1,048,576 bytes)**.
- Markdown syntax is imported literally as plain text. Imported HTML is also literal text, never executed.
- Both client and server validate type and size. The server additionally rejects invalid UTF-8 and NUL-containing binary content.
- The editable document JSON has a separate **3 MiB** limit and maximum nesting depth of 30. A file with an unusually large number of short lines may exceed the expanded editor JSON limit and be rejected with a useful error.
- Files go through a bounded raw request in memory, become PostgreSQL document JSON, and are not retained on disk. No object-storage account is needed.

## Tests and production build

With the local Docker database running, create a separate test database once:

```bash
docker compose exec postgres createdb -U folio folio_test
npm test
npm run build
```

`.env.example` points `TEST_DATABASE_URL` at that database. If it already exists, skip `createdb`. Tests create a unique schema in the disposable database and drop only that schema afterwards. Tests refuse a missing test URL or a URL equal to `DATABASE_URL`.

The suite checks owner/shared/unrelated access, owner-only sharing, duplicate sharing, identity and input validation, formatting preservation, plain-text imports and limits, and concurrent save protection. [VERIFICATION.md](VERIFICATION.md) records the checks actually performed in this session.

For a standalone production check:

```bash
npm run build
NODE_ENV=production FRONTEND_ORIGIN=http://localhost:3001 npm start
```

Open http://localhost:3001; Express serves `dist/client`. In production, the server requires `FRONTEND_ORIGIN`. The Vercel deployment instead serves frontend files from the CDN and exports the Express app as a Function.

## Deployment

Follow [DEPLOYMENT.md](DEPLOYMENT.md) for exact GitHub, Neon Free, and Vercel Hobby steps using the free `vercel.app` URL. No domain purchase is needed. No cloud services have been created and the application has not been deployed during this session.

## Interface and motion

The document library uses responsive preview cards populated from saved document content. The editor keeps a quiet page surface, a sticky formatting toolbar, and visible save feedback. The mobile toolbar scrolls horizontally so controls stay usable without widening the page; the smallest action bar stacks instead of clipping.

Motion uses CSS only: short button hover/press responses, a 2px card lift on precise pointers, a short dialog entrance, and keyed save-feedback/check transitions. `prefers-reduced-motion: reduce` disables animations and transitions and removes interaction transforms. Native selects keep the operating system's accessible behavior. There are no animation-library dependencies. A keyboard skip link and current-section semantics are included.

## Limitations and next improvements

- Demo identity switching is impersonation by design. Add real authentication and derive identity from a verified session before handling private data.
- Collaboration is asynchronous. There are no presence indicators or real-time synchronization. Atomic version checks reject stale writes with HTTP 409; a user must copy/download their draft and reload, then merge manually. Draft downloads are plain text and do not preserve formatting.
- No deletion, share revocation, version history, pagination, or offline draft storage. All accessible document summaries load in one request; this is intended for a small demo dataset.
- Free hosting/database allowances and scale-to-zero can add cold-start delay. Check the current provider terms before deployment. Preview environments should use a separate Neon branch/database if you enable them.
- Production deployment, real Neon connectivity, and provider routing require a post-deployment smoke test; local success does not establish hosted success.
- Google Fonts is optional presentation only; local font fallbacks work when it is unavailable. The editor is the largest browser bundle; route splitting is a reasonable next optimization.

See [ARCHITECTURE.md](ARCHITECTURE.md), [AI_WORKFLOW.md](AI_WORKFLOW.md), and [SUBMISSION.md](SUBMISSION.md) for engineering decisions and assessment handoff.
