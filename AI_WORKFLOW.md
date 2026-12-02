# AI workflow — draft for personal review

## What actually happened in this Codex session

The user supplied the assessment specification, requested implementation in `/Users/abdullahmohammed/Developer/ajaija/docs`, selected Vercel with a free `vercel.app` URL, and supplied `https://github.com/abdmohd2003/docs-ajaia.git` as the push destination. The user instructed Codex not to deploy or create paid services without asking.

Codex inspected the destination and parent folder and found no application or repository instructions to preserve. It built Folio using React/TypeScript, Express/TypeScript, Tiptap, PostgreSQL, and direct `pg` queries. It prepared a SQL schema initializer, deterministic seed data, local Docker configuration, an environment example, a Vercel Function entry point, and deployment documentation. Implementation was staged in the Codex workspace for testing before copying it into the requested destination.

Codex used terminal tools, read the frontend-design and Sites local-development guidance, and consulted official Tiptap, Vercel, and Neon documentation. It did not use another AI tool or delegate to subagents during this session. Reading test guidance is not the same as running a tool: actual browser verification used Codex's computer-use browser controls.

## Review and changes made by Codex

- Kept explicit saving to make success, failure, and retry states easy to understand.
- Added owner-or-shared backend access checks and owner-only grants rather than trusting the visible dashboard.
- Added a composite share constraint and idempotent sharing behavior.
- Added atomic version checks and a conflict recovery prompt to prevent silent stale overwrites.
- Shared the editor schema with backend validation and imported Markdown as plain text.
- Changed deployment preparation to one Vercel project plus pooled Neon PostgreSQL after the user's hosting decision.
- Reviewed real integration-test failures. Two initial assertions omitted a canonical default ordered-list attribute (`type: null`); the fixtures were corrected and the suite rerun successfully.
- Found a browser dirty-state bug caused by PostgreSQL JSONB property ordering and changed draft comparison to stable key ordering. Also adjusted the small-screen layout and kept the demo identity disclaimer visible on mobile.
- Prevented identity/navigation changes during an in-flight save and returned the exact atomically updated row instead of doing a separate post-update read.

## Verification

See `VERIFICATION.md` for exact completed checks and the limits. Codex ran the TypeScript checks, production build, and real PostgreSQL integration suite. Browser actions and outcomes are listed there only when observed. No live Vercel or Neon test is claimed.

## Personal input required before submission

- **[YOUR INPUT]** Review the source and explain the access query and atomic version check in your own words.
- **[YOUR INPUT]** Record your own product/engineering review, changes, and tests after you perform them. This draft does not claim you personally reviewed or tested anything.
- **[YOUR INPUT]** Describe any other AI tools you actually used, if any; none are assumed here.
- **[YOUR INPUT]** Complete deployment/account steps, verify the hosted app, and enter the real URLs in `SUBMISSION.md`.
- **[YOUR INPUT]** Record a walkthrough and explain the remaining limitations honestly.

## UI polish follow-up

The user requested a visible UI improvement, subtle motion, reduced-motion support, mobile checks, and a check for Ponytail, Taste, Unslop, Playwright, Context7, Impeccable, and REA. Codex found the local Taste and frontend-design skills and Playwright controls in the built-in browser. Plugin discovery found Context7 available but not installed. No accessible Ponytail, Unslop, Impeccable, or REA tool was found. No additional plugin or animation dependency was installed. The typography and interaction guidance relevant to this document application was applied; a marketing-page effects pipeline was not applied to the editor.

Codex consulted the public React Bits and Code and Chill Store pages for general interaction inspiration, without copying their component source, templates, assets, or signature effects. It implemented original CSS transitions/keyframes, responsive document cards, clearer save feedback, and improved touch layouts. Browser tests and their limits are recorded in the follow-up section of `VERIFICATION.md`.

The user initially requested a separate branch, then explicitly changed the instruction to merge the update. Codex prepared the verified UI update for `main`; no deployment was requested or performed. This does not claim personal review or testing by the user.
