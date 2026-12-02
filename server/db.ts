import "dotenv/config";
import pg from "pg";
export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString)
    throw new Error(
      "DATABASE_URL is required. Copy .env.example and configure PostgreSQL.",
    );
  return new pg.Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 10000,
  });
}
export const migration = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY, title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  content JSONB NOT NULL, preview TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL REFERENCES users(id), version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS document_shares (
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY(document_id, user_id)
);
CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents(owner_id);
CREATE INDEX IF NOT EXISTS shares_user_idx ON document_shares(user_id);
`;
export const demoUsers = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Maya Patel",
    email: "maya@example.test",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Alex Chen",
    email: "alex@example.test",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "Jordan Lee",
    email: "jordan@example.test",
  },
];
export async function seed(pool: pg.Pool) {
  for (const u of demoUsers)
    await pool.query(
      "INSERT INTO users(id,name,email) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING",
      [u.id, u.name, u.email],
    );
  const content = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "A little room for your next idea." }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Welcome to Folio. Capture a thought, give it some shape, and invite someone to work on it with you.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Make yourself at home" }],
      },
      {
        type: "bulletList",
        content: [
          "Try bold, italic, headings, and lists in the toolbar.",
          "Save your changes before switching documents or demo users.",
          "Share this document with Alex, then switch to Alex to find it.",
        ].map((text) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text }] }],
        })),
      },
    ],
  };
  await pool.query(
    `INSERT INTO documents(id,title,content,preview,owner_id) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING`,
    [
      "10000000-0000-4000-8000-000000000001",
      "Welcome to your writing space",
      JSON.stringify(content),
      "A little room for your next idea. Welcome to Folio.",
      demoUsers[0].id,
    ],
  );
}
