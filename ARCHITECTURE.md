# Architecture

## Request path

```text
React / Tiptap browser
  /api + X-Demo-User
       |
       v
Express API (local process or Vercel Node Function)
       |
       v
PostgreSQL (local Docker or hosted Neon pooled endpoint)
```

`client/App.tsx` contains a document library, editor, and owner-only sharing dialog. `client/api.ts` centralizes the configurable API URL, identity header, and readable errors. Saving is explicit to keep the failure/retry behavior understandable. React owns the draft title/content; Tiptap supplies formatting commands and document JSON. A stable-key signature compares drafts with the saved baseline, avoiding false dirty states caused by PostgreSQL JSONB property ordering. Navigation warns about unsaved work; it cannot provide crash recovery.

`server/app.ts` exports an application factory. `server/index.ts` binds a local/standalone port. `api/handler.ts` exports the same app without listening, for Vercel. The Vite build emits static files to `dist/client`; `vercel.json` routes `/api/*` to the Function. All UI navigation uses component state, so no frontend catch-all rewrite is needed. PostgreSQL credentials stay server-side. The Function's global `pg` pool uses at most five connections per warm instance, a short idle timeout, and Vercel's pool lifecycle helper. Neon's pooled URL prevents each function instance from consuming a separate direct backend connection for every request.

## Data model

- `users`: UUID ID, display name, unique email. Three deterministic demo identities are seeded.
- `documents`: UUID ID, title, JSONB content, text preview, owner FK, integer version, creation/update timestamps.
- `document_shares`: document FK + user FK composite primary key and creation timestamp. Every share gives editing access; there are no reader roles.

Foreign keys preserve references. The composite primary key and `ON CONFLICT DO NOTHING` prevent duplicate grants, including simultaneous requests. Owner and share-recipient indexes support library lookups. Parameterized queries avoid interpolating user input into SQL. Schema initialization and seed commands are idempotent and preserve existing records; they are explicitly run before deployment, not per request or per build. This is one initial schema, not a full migration framework.

## Access control

`GET /api/users` exposes seeded demo identities. All document routes require a syntactically valid existing user ID in `X-Demo-User`. Library queries include owned documents and explicit shares. A shared route middleware checks owner-or-shared access before read, update, or share management; missing and inaccessible documents both return 404. Share listing and granting additionally require ownership; shared editors receive 403. Invalid users, self-shares, malformed titles/IDs/content, and duplicate shares have deliberate outcomes.

**The caller can forge `X-Demo-User`. These checks implement demo authorization relative to a selected identity, not production security.** CORS controls browser cross-origin access, not identity verification. A production version needs authentication, rate limits, and an audited authorization boundary.

## Content and import

A shared `shared/editor.ts` configures the Tiptap StarterKit schema on both client and server. The backend reconstructs and checks a ProseMirror document before storing canonical JSON, with a 3 MiB size cap and depth cap. Supported functionality includes bold, italic, underline, headings 1–3, lists, and undo/redo. Rich text is rendered by Tiptap; uploaded text is inserted as text nodes, never raw HTML. The upload endpoint accepts a raw bounded UTF-8 byte stream with a filename query parameter and validates `.txt`/`.md`, non-empty content, byte length, encoding, and binary NULs. Markdown is intentionally literal editable text to avoid an additional conversion surface.

## Concurrent editing

Every save includes the version the user opened. The database update is one atomic `UPDATE ... WHERE id = $id AND version = $version`, incrementing version and returning the exact row written. A stale write affects zero rows and returns 409. This avoids silent last-write-wins overwrites, including truly simultaneous saves. The UI retains the draft, offers a plain-text download, and warns before reloading the current version. There is no automatic merge, CRDT, polling, or real-time collaboration. New shared edits appear when a document is reopened or reloaded.

## Priorities and tradeoffs

The assessment's complete create/edit/import/share/reopen flow, explicit save feedback, server authorization, persistence, and meaningful database-backed tests took priority. Direct `pg` plus a short schema avoids an ORM code-generation step and keeps the SQL and version check visible. Deployment is a single Vercel project plus Neon rather than a second API service. Authentication, real-time synchronization, version history, revocation, pagination, and recovery are future work. Integration tests use actual PostgreSQL rather than mocks so joins, constraints, and conditional writes are exercised.
