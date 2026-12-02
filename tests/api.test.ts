import { signature } from "../shared/documentState.js";
import "dotenv/config";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import supertest from "supertest";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app.js";
import { migration, seed, demoUsers } from "../server/db.js";

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString)
  throw new Error(
    "TEST_DATABASE_URL must point to a disposable PostgreSQL test database.",
  );
if (connectionString === process.env.DATABASE_URL)
  throw new Error("Use a separate test database, not DATABASE_URL.");
const namespace = "folio_test_" + randomUUID().replaceAll("-", "");
const admin = new pg.Pool({ connectionString });
const pool = new pg.Pool({
  connectionString,
  options: `-c search_path=${namespace}`,
});
const api = supertest(createApp(pool));
const [owner, guest, unrelated] = demoUsers;
const content = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 2 },
      content: [
        {
          type: "text",
          text: "Hello",
          marks: [{ type: "bold" }, { type: "italic" }, { type: "underline" }],
        },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "A bullet" }],
            },
          ],
        },
      ],
    },
    {
      type: "orderedList",
      attrs: { start: 1, type: null },
      content: [
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "A number" }],
            },
          ],
        },
      ],
    },
  ],
};
async function create() {
  return (
    await api
      .post("/api/documents")
      .set("X-Demo-User", owner.id)
      .send({ title: "Private draft" })
      .expect(201)
  ).body;
}
async function share(id: string) {
  return api
    .post(`/api/documents/${id}/shares`)
    .set("X-Demo-User", owner.id)
    .send({ userId: guest.id })
    .expect(201);
}
before(async () => {
  await admin.query(`CREATE SCHEMA ${namespace}`);
  await pool.query(migration);
  await seed(pool);
});
after(async () => {
  await pool.end();
  await admin.query(`DROP SCHEMA ${namespace} CASCADE`);
  await admin.end();
});
test("health checks a live PostgreSQL connection", async () => {
  await api.get("/api/health").expect(200, { status: "ok" });
});
test("three seeded demo users are discoverable", async () => {
  const r = await api.get("/api/users").expect(200);
  assert.equal(r.body.length, 3);
});
test("owner can access their persisted document", async () => {
  const d = await create();
  const r = await api
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id)
    .expect(200);
  assert.equal(r.body.ownerId, owner.id);
  assert.equal(r.body.title, "Private draft");
});
test("shared user can access, rename, and edit; all formatting survives reopening", async () => {
  const d = await create();
  await share(d.id);
  await api
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", guest.id)
    .expect(200);
  await api
    .put(`/api/documents/${d.id}`)
    .set("X-Demo-User", guest.id)
    .send({ title: "Edited together", content, version: 1 })
    .expect(200);
  const r = await api
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id)
    .expect(200);
  assert.equal(r.body.title, "Edited together");
  assert.equal(r.body.version, 2);
  assert.deepEqual(r.body.content, content);
});
test("unrelated user cannot read or modify an unshared document", async () => {
  const d = await create();
  await api
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", unrelated.id)
    .expect(404);
  await api
    .put(`/api/documents/${d.id}`)
    .set("X-Demo-User", unrelated.id)
    .send({ title: "Attack", content, version: 1 })
    .expect(404);
});
test("a shared editor cannot grant access or inspect owner-only share management", async () => {
  const d = await create();
  await share(d.id);
  await api
    .post(`/api/documents/${d.id}/shares`)
    .set("X-Demo-User", guest.id)
    .send({ userId: unrelated.id })
    .expect(403);
  await api
    .get(`/api/documents/${d.id}/shares`)
    .set("X-Demo-User", guest.id)
    .expect(403);
});
test("only accessible owned and shared documents appear in a user library", async () => {
  const d = await create();
  let r = await api
    .get("/api/documents")
    .set("X-Demo-User", guest.id)
    .expect(200);
  assert.ok(!r.body.some((x: { id: string }) => x.id === d.id));
  await share(d.id);
  r = await api.get("/api/documents").set("X-Demo-User", guest.id).expect(200);
  assert.ok(
    r.body.some(
      (x: { id: string; ownerId: string }) =>
        x.id === d.id && x.ownerId === owner.id,
    ),
  );
});
test("duplicate shares are idempotent and create only one row", async () => {
  const d = await create();
  await share(d.id);
  await api
    .post(`/api/documents/${d.id}/shares`)
    .set("X-Demo-User", owner.id)
    .send({ userId: guest.id })
    .expect(200);
  const r = await api
    .get(`/api/documents/${d.id}/shares`)
    .set("X-Demo-User", owner.id)
    .expect(200);
  assert.equal(r.body.length, 1);
});
test("missing, malformed, and unknown demo identities are rejected", async () => {
  await api.get("/api/documents").expect(401);
  await api.get("/api/documents").set("X-Demo-User", "invalid").expect(401);
  await api.get("/api/documents").set("X-Demo-User", randomUUID()).expect(401);
});
test("missing documents, invalid identifiers, unknown recipients, and self shares have useful errors", async () => {
  await api
    .get(`/api/documents/${randomUUID()}`)
    .set("X-Demo-User", owner.id)
    .expect(404);
  await api
    .get("/api/documents/not-a-uuid")
    .set("X-Demo-User", owner.id)
    .expect(400);
  const d = await create();
  for (const id of [owner.id, randomUUID()])
    await api
      .post(`/api/documents/${d.id}/shares`)
      .set("X-Demo-User", owner.id)
      .send({ userId: id })
      .expect(400);
});
test("stale saves return 409 and preserve the winning edit", async () => {
  const d = await create();
  const body = { title: "First writer", content, version: 1 };
  await api
    .put(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id)
    .send(body)
    .expect(200);
  await api
    .put(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id)
    .send({ ...body, title: "Stale writer" })
    .expect(409);
  const r = await api
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id);
  assert.equal(r.body.title, "First writer");
});
test("two simultaneous saves have exactly one winner", async () => {
  const d = await create();
  const responses = await Promise.all(
    ["A", "B"].map((title) =>
      api
        .put(`/api/documents/${d.id}`)
        .set("X-Demo-User", owner.id)
        .send({ title, content, version: 1 }),
    ),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
});
test("empty or overlong titles and unsupported content are rejected", async () => {
  for (const title of [" ", "x".repeat(161)])
    await api
      .post("/api/documents")
      .set("X-Demo-User", owner.id)
      .send({ title })
      .expect(400);
  const d = await create();
  for (const value of [
    null,
    { type: "doc", content: [{ type: "script" }] },
    { type: "text", text: "root" },
  ])
    await api
      .put(`/api/documents/${d.id}`)
      .set("X-Demo-User", owner.id)
      .send({ title: "Valid", content: value, version: 1 })
      .expect(400);
});
for (const filename of ["notes.txt", "notes.md"])
  test(`imports ${filename} as editable plain text`, async () => {
    const text = "# Heading\n**Literal Markdown** <script>alert(1)</script>";
    const r = await api
      .post("/api/documents/import")
      .query({ filename })
      .set("X-Demo-User", owner.id)
      .set("Content-Type", "application/octet-stream")
      .send(Buffer.from(text))
      .expect(201);
    assert.equal(r.body.title, "notes");
    assert.equal(r.body.content.content[0].type, "paragraph");
    assert.equal(r.body.content.content[0].content[0].text, "# Heading");
    const reopened = await api
      .get(`/api/documents/${r.body.id}`)
      .set("X-Demo-User", owner.id)
      .expect(200);
    assert.deepEqual(reopened.body.content, r.body.content);
  });
test("server rejects unsupported, empty, binary, non UTF-8, and oversized imports", async () => {
  for (const [filename, bytes, status] of [
    ["bad.html", Buffer.from("hello"), 400],
    ["empty.txt", Buffer.alloc(0), 400],
    ["binary.txt", Buffer.from([0, 65]), 400],
    ["invalid.txt", Buffer.from([0xff, 0xfe]), 400],
    ["big.md", Buffer.alloc(1024 * 1024 + 1, 65), 413],
  ] as const)
    await api
      .post("/api/documents/import")
      .query({ filename })
      .set("X-Demo-User", owner.id)
      .set("Content-Type", "application/octet-stream")
      .send(bytes)
      .expect(status);
});
test("malformed JSON is a 400, not an internal error", async () => {
  await api
    .post("/api/documents")
    .set("X-Demo-User", owner.id)
    .set("Content-Type", "application/json")
    .send("{bad")
    .expect(400);
});
test("content and sharing survive replacing the API application instance", async () => {
  const d = await create();
  await share(d.id);
  await api
    .put(`/api/documents/${d.id}`)
    .set("X-Demo-User", owner.id)
    .send({ title: "Persistent", content, version: 1 })
    .expect(200);
  const fresh = supertest(createApp(pool));
  const r = await fresh
    .get(`/api/documents/${d.id}`)
    .set("X-Demo-User", guest.id)
    .expect(200);
  assert.deepEqual(r.body.content, content);
});

test("saved-state comparison ignores JSONB key order but notices content changes", () => {
  const first = {
    type: "doc",
    content: [
      { type: "paragraph", content: [{ type: "text", text: "saved" }] },
    ],
  };
  const reordered = {
    content: [
      { content: [{ text: "saved", type: "text" }], type: "paragraph" },
    ],
    type: "doc",
  };
  assert.equal(signature("Title", first), signature("Title", reordered));
  assert.notEqual(signature("Title", first), signature("Renamed", reordered));
  reordered.content[0].content[0].text = "changed";
  assert.notEqual(signature("Title", first), signature("Title", reordered));
});

test("a text file exactly at the 1 MiB upload limit can be imported", async () => {
  const result = await api
    .post("/api/documents/import")
    .query({ filename: "limit.txt" })
    .set("X-Demo-User", owner.id)
    .set("Content-Type", "application/octet-stream")
    .send(Buffer.alloc(1024 * 1024, 65))
    .expect(201);
  assert.equal(
    result.body.content.content[0].content[0].text.length,
    1024 * 1024,
  );
});
