# Assessment submission

## Links — complete before submitting

- **Live app URL:** https://docs-ajaia.vercel.app/
- **Source:** https://github.com/abdmohd2003/docs-ajaia
- **Walkthrough video:** https://www.loom.com/share/f3c6a2af01494dabb7d0b378328edddd
- **Reviewer instructions:** [YOUR INPUT: confirm production URL is accessible without your Vercel account; include any deployment protection instructions if necessary]

## Included deliverables

React/TypeScript dashboard and Tiptap editor; Express/TypeScript API; PostgreSQL schema, ownership and shares; three seeded demo users; plain-text import; explicit save feedback; optimistic version conflict protection; database integration tests; Docker local setup; Vercel configuration; `.env.example`; README, architecture, AI workflow, deployment and verification documentation; an example import file; CI workflow.

## Completed behavior

Create and rename documents; edit bold/italic/underline/headings/lists; persist rich JSON in PostgreSQL; reopen after refresh; import non-empty UTF-8 `.txt`/`.md` files up to 1 MiB as plain text; distinguish owned/shared documents; switch demo users; grant edit access as owner; reject unrelated access and non-owner grants; avoid duplicate shares; retain drafts on save failures and reject stale versions.

## Reviewer's suggested path

Start as Maya Patel, create and format a document, save, refresh and reopen. Share with Alex Chen; switch to Alex and open **Shared with you**; edit and save. Switch back to Maya and reopen. Jordan Lee has no access unless invited. Import `examples/team-notes.md` and observe literal Markdown. Try two tabs for a version conflict.

## Walkthrough outline

1. Show the library, demo selector, and clear demo authentication disclaimer.
2. Create/rename a document, use formatting and lists, save, and refresh to prove persistence.
3. Import a Markdown file and explain literal text and the 1 MiB file limit.
4. Share as owner, switch to the recipient, edit, and show the owner can reopen those changes.
5. Show Jordan's lack of access and explain server checks, not just UI filtering.
6. Use two tabs to demonstrate a conflict. Explain that the draft is kept but merges are manual.
7. Briefly show the API factory, SQL ownership/share model, atomic version update, and real database tests.
8. Explain Vercel + Neon, environment variables, and the limitations below.

## Verification and limitations

Read `VERIFICATION.md` for actual local checks. **The application has not been deployed by Codex and no hosted smoke test is claimed.** Fill in the live link only after you deploy and verify it.

Identity selection is deliberately impersonable demo behavior, not secure authentication. Collaboration is asynchronous with conflict detection, not real-time synchronization or automatic merging. There is no offline recovery, version history, deletion, pagination, or access revocation. Imports can also hit the 3 MiB expanded editor-content limit. Free hosting/database compute can cold start.
