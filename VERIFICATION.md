# Verification performed by Codex

Date: December 3, 2026 (Asia/Kolkata).

## Passed locally

- `npm run db:init` and `npm run db:seed` against an isolated real PostgreSQL 18 instance. Docker was installed but its daemon was unavailable, so Codex used the existing local PostgreSQL binaries with a temporary cluster in the Codex scratch workspace. Existing user databases were not modified.
- `npm test`: **20 passed, 0 failed**, including owner/shared/unrelated access, owner-only grants, duplicate shares, invalid/missing identities and resources, shared edits and formatting, valid/invalid imports, an upload exactly at 1 MiB, malformed JSON, persistence across new app instances, stale saves, two truly simultaneous saves, and a regression for JSONB object-key ordering in dirty-state comparison.
- `npm run build`: frontend/backend TypeScript checks, Vite production output, and compiled Node server output all completed. Vite reported a non-failing bundle-size warning (the editor is the largest dependency).
- Started `npm run dev` and used the actual browser interface to create and rename a document, type and bold its content, save, refresh, and reopen. Confirmed bold remained active and the reopened document displayed **All changes saved**.
- Used the actual sharing dialog to grant Alex access as Maya. Switched to Alex, found the document in **Shared with you**, opened it, edited, and saved. The shared editor lacked owner sharing controls.
- Opened the same saved version in two browser tabs. Saved in one, then saved a different title in the other. The second tab showed **Save failed**, retained its draft title, explained the newer version, and offered draft download/reload controls. A screenshot was saved in the Codex output folder.
- Observed the library/editor at the narrow default browser width and adjusted the responsive navigation, save status, and identity disclaimer. This is not a full device compatibility audit.
- Started the compiled standalone production server on another local port. HTTP checks confirmed built frontend assets were served, `/api/health` queried PostgreSQL successfully, and a newly started process reopened the previously saved shared document at its latest version with the recipient identity.

## Not verified / remaining reviewer work

- Browser file-picker import verification was interrupted before a successful upload outcome was observed. Both `.txt` and `.md` API imports, content persistence, literal Markdown behavior, invalid encoding/type/binary/size rejection, and the valid size boundary passed automated tests. An end-to-end browser upload should still be checked.
- No hosted Neon database was provisioned and no Vercel deployment was performed. Provider account setup, live TLS connectivity, Vercel function routing, production environment configuration, reviewer access, and cold-start behavior require the user to deploy and run the smoke checklist in `DEPLOYMENT.md`.
- The Vercel entry point is included in TypeScript compilation; the local production check uses the standalone Express server, not Vercel's hosted runtime.
- The Docker Compose file and GitHub Actions workflow are provided; the Docker path was not run locally. GitHub Actions status can be checked in the repository after pushing; this file does not claim an unobserved cloud CI result.
- No exhaustive mobile-device, screen-reader, browser compatibility, load, or offline-recovery testing was performed. Browser network failure UI was not independently simulated; the observed failed save was a real stale-version conflict.

No real authentication, real-time merge, deployed URL, or personal testing by the user is claimed.
