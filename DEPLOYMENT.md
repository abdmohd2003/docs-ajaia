# Deploy Folio to Vercel + Neon

This guide matches the checked-in project. No deployment or hosted database has been created by Codex. You perform the steps below. The app needs no paid service or custom domain.

## 1. GitHub

Source repository: https://github.com/abdmohd2003/docs-ajaia

The repository root must contain `package.json`, `vercel.json`, `api/`, `client/`, and `server/`. Although your local folder is named `docs`, the application is at the **repository root**, so Vercel's Root Directory is `.` (leave its default). Do not enter `docs` unless you later reorganize the repository yourself.

Once the authorized push is complete, open the repository and confirm these files appear on `main`. `.env`, `node_modules`, `dist`, local databases, and test drafts are excluded. For future updates:

```bash
cd /Users/abdullahmohammed/Developer/ajaija/docs
git status
git add <specific-files-you-changed>
git commit -m "Describe the change"
git push origin main
```

## 2. Neon: create hosted PostgreSQL on Free

1. Sign in at https://console.neon.tech and create a project named `folio-docs`.
2. Select the **Free** plan. Do not select a paid plan or enable a paid upgrade. Review the current allowances shown in the provider UI; this small assessment is intended for Free.
3. Choose a nearby available region. You can later align the Vercel Function region with it; the app works across regions at additional latency.
4. Use the default database/role or create a database named `folio`.
5. Click **Connect**, select your database/role, and enable **Connection pooling**. Copy the PostgreSQL connection string with a hostname containing `-pooler` and preserve its TLS parameters (`sslmode=require`, and any other parameters Neon includes).
6. On your computer, copy `.env.example` to `.env` if needed. Put that URL in `DATABASE_URL` using a text editor. Keep it private; do not paste it into the GitHub README, source code, terminal command history, or any `VITE_` variable.
7. Initialize and seed from the project root:

```bash
npm ci
npm run db:init
npm run db:seed
```

These commands use `.env` and connect to Neon. They create tables and three demo users: Maya Patel, Alex Chen, and Jordan Lee, plus Maya's welcome document. Repeating the commands does not reset existing documents or users. They must run before the first app request. The build does not mutate the database.

Do not point `TEST_DATABASE_URL` at this live database. Use local PostgreSQL or a separate disposable Neon database for integration tests.

Neon's Free plan is suitable for a small prototype and scales idle compute to zero; the first database request may be slower. Allowances can change. Check the current [Neon plans](https://neon.com/docs/introduction/plans) and [pooling guidance](https://neon.com/docs/connect/connection-pooling) before choosing a plan.

## 3. Vercel: import the repository

1. Sign in at https://vercel.com with your GitHub account. Use an eligible free **Hobby** account for this personal assessment; review the plan terms in your account.
2. Choose **Add New → Project**, import `abdmohd2003/docs-ajaia`, and grant access to that repository when GitHub requests it.
3. Use a project name such as `docs-ajaia`; Vercel will assign an available free `*.vercel.app` URL. No domain registration or DNS setup is required.
4. Check these build settings (the committed config supplies the build/output values):

| Setting          | Value                              |
| ---------------- | ---------------------------------- |
| Framework preset | Vite                               |
| Root Directory   | `.` / repository root              |
| Node.js version  | 22.x (or a supported version >=22) |
| Install command  | `npm ci`                           |
| Build command    | `npm run build`                    |
| Output Directory | `dist/client`                      |

Do not select the standalone Express framework preset. This is a Vite project with an `api/handler.ts` Node Function, so it needs the static Vite build and the API Function together. Do not configure `npm start` as a Vercel start command. Vercel handles HTTP listening itself.

5. Before clicking **Deploy**, add these environment variables, scoped to **Production**:

| Name              | Value                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`    | The private pooled Neon URL from step 2, with TLS query parameters intact.                                                            |
| `VITE_API_URL`    | `/api`                                                                                                                                |
| `FRONTEND_ORIGIN` | `https://YOUR-ASSIGNED-PROJECT.vercel.app` without a trailing slash, if already known. See the next step if the URL is not yet known. |

`PORT` and `TEST_DATABASE_URL` are not required on Vercel. Do not add the database URL as a `VITE_` variable. Vite substitutes `VITE_API_URL` at build time; changing it requires a redeploy.

If the final production URL is not yet known, you can leave `FRONTEND_ORIGIN` unset for the first deployment. The Function uses Vercel's `VERCEL_PROJECT_PRODUCTION_URL` system variable as its fallback; requests from this same-origin frontend also do not require cross-origin permission. After deployment, copy the exact stable production URL from **Settings → Domains**, add `FRONTEND_ORIGIN`, and redeploy. Do not use a guessed URL or a per-commit preview URL as the stable production origin.

6. Click **Deploy** yourself. The deployment installs dependencies, typechecks and builds the app, serves static frontend files, and bundles `api/handler.ts` as a Node Function. `vercel.json` forwards `/api/*` to that Function. The app never stores document data on the Function filesystem.
7. Confirm **Ready**, open the assigned production URL, and set/confirm the exact `FRONTEND_ORIGIN`. If you changed environment settings, open **Deployments → latest deployment → Redeploy** so the new values take effect.

The implementation follows Vercel's [Vite with Functions documentation](https://vercel.com/docs/frameworks/frontend/vite), [routing configuration](https://vercel.com/docs/project-configuration/vercel-json), and [connection-pooling guidance](https://vercel.com/kb/guide/connection-pooling-with-functions). It uses a module-level `pg` pool and `attachDatabasePool` for function suspension.

## 4. Verify the live app

1. Visit `https://YOUR-PROJECT.vercel.app/api/health`; it should return `{"status":"ok"}`. This performs a real database query.
2. Visit `/api/users`; confirm three seeded demo users.
3. At the homepage, create, rename, format, and save a document as Maya. Refresh and reopen it.
4. Share with Alex, switch to Alex, find it under **Shared with you**, edit, and save. Switch back to Maya and reopen.
5. Switch to Jordan and confirm the unshared document does not appear.
6. Import `examples/team-notes.md`; verify the literal Markdown text is editable and saved.
7. Use two tabs to open the same document. Save a change in one, then attempt to save in the other: the second save should show a conflict while keeping its draft.
8. Record the actual production URL in `SUBMISSION.md`. Update `VERIFICATION.md` only with the hosted checks you personally completed.

## Preview deployments and access

Start with production environment variables only. If you want usable branch previews, provide each preview environment with a separate disposable Neon branch/database, initialize/seed it, and set its `DATABASE_URL` and `VITE_API_URL=/api`. Preview deployments sharing the production database also share all demo data. Same-origin `/api` requests work on preview URLs even when the CORS origin is the stable production URL.

Vercel may protect preview URLs with account access. Check the reviewer can open the **production** URL in a private/incognito window. Adjust your project's deployment protection only if needed and within the options offered by your plan. Remember the app itself has demo identities and cannot protect private content.

## Troubleshooting

- **API returns HTML or 404:** confirm Root Directory is the repo root, `api/handler.ts` was pushed, Vite preset is selected, and `vercel.json` is present. Do not rewrite `/api/*` to `index.html`.
- **Database errors / function initialization failure:** verify the server-only `DATABASE_URL`, pooled hostname, TLS parameters, Neon project availability, and function logs. Never disable TLS certificate checks to fix a connection error.
- **Tables/users missing:** run `npm run db:init` and `npm run db:seed` locally with `.env` pointing at the same Neon database configured in Production.
- **Changes to environment values have no effect:** redeploy. Public Vite values are compiled into the bundle.
- **Slow first request:** Neon compute or the Function may be waking up. Retry; the UI preserves unsaved edits after failures.
- **Build warning about bundle size:** Tiptap is the largest dependency. The warning does not fail the build. Splitting the editor is a future optimization.

No hosted smoke test has been completed by Codex, because no deployment was authorized. A passing local build and integration suite do not prove provider routing, account configuration, or live database connectivity.
