import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cors from "cors";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type pg from "pg";
import { z } from "zod";
import { getSchema } from "@tiptap/core";
import { extensions } from "../shared/editor.js";
import {
  MAX_IMPORT_BYTES,
  MAX_DOCUMENT_BYTES,
  type Content,
} from "../shared/types.js";

const uuid = z.string().uuid();
const titleSchema = z.string().trim().min(1).max(160);
const schema = getSchema(extensions());
class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function contentInput(value: unknown): { content: Content; preview: string } {
  const serialized = JSON.stringify(value);
  if (!serialized || Buffer.byteLength(serialized) > MAX_DOCUMENT_BYTES)
    throw new HttpError(
      400,
      "Editor content must be at most 3 MiB of JSON. Files with very many lines may exceed this after import.",
    );
  function depth(node: unknown, level = 0): void {
    if (level > 30) throw new HttpError(400, "Document nesting is too deep.");
    if (
      node &&
      typeof node === "object" &&
      "content" in node &&
      Array.isArray(node.content)
    )
      for (const child of node.content) depth(child, level + 1);
  }
  depth(value);
  try {
    const node = schema.nodeFromJSON(value);
    if (node.type.name !== "doc") throw new Error("Expected document");
    node.check();
    return {
      content: node.toJSON() as Content,
      preview: node.textBetween(0, node.content.size, " ").slice(0, 220),
    };
  } catch {
    throw new HttpError(
      400,
      "Content must be a valid supported editor document.",
    );
  }
}
const selection = `SELECT d.id, d.title, d.content, d.preview, d.owner_id AS "ownerId", u.name AS "ownerName", d.version, d.updated_at AS "updatedAt" FROM documents d JOIN users u ON u.id=d.owner_id`;
export function createApp(
  pool: pg.Pool,
  options: { origin?: string; staticDir?: string } = {},
) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: options.origin ?? "http://localhost:5173",
      methods: ["GET", "POST", "PUT"],
      allowedHeaders: ["Content-Type", "X-Demo-User"],
    }),
  );
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.get("/api/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  });
  app.get("/api/users", async (_req, res) => {
    res.json(
      (await pool.query("SELECT id,name,email FROM users ORDER BY name")).rows,
    );
  });
  // This header selects a demo identity. It is deliberately NOT authentication.
  app.use("/api", async (req, res, next) => {
    const parsed = uuid.safeParse(req.header("X-Demo-User"));
    if (!parsed.success) throw new HttpError(401, "Select a valid demo user.");
    const user = await pool.query("SELECT id FROM users WHERE id=$1", [
      parsed.data,
    ]);
    if (!user.rowCount) throw new HttpError(401, "Demo user does not exist.");
    res.locals.userId = parsed.data;
    next();
  });
  app.post(
    "/api/documents/import",
    express.raw({ type: "application/octet-stream", limit: MAX_IMPORT_BYTES }),
    async (req, res) => {
      const filename = z.string().min(1).max(255).parse(req.query.filename);
      if (!/\.(txt|md)$/i.test(filename))
        throw new HttpError(
          400,
          "Import a .txt or .md file. Markdown is imported as plain text.",
        );
      if (!Buffer.isBuffer(req.body) || !req.body.length)
        throw new HttpError(
          400,
          "Choose a non-empty UTF-8 text file (up to 1 MiB).",
        );
      let text: string;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(req.body);
      } catch {
        throw new HttpError(400, "The file must contain valid UTF-8 text.");
      }
      if (text.includes("\0"))
        throw new HttpError(400, "Binary files are not supported.");
      const content = {
        type: "doc",
        content: text
          .replace(/\r\n?/g, "\n")
          .split("\n")
          .map((line) => ({
            type: "paragraph",
            ...(line ? { content: [{ type: "text", text: line }] } : {}),
          })),
      };
      const normalized = contentInput(content);
      const id = randomUUID();
      const title =
        filename
          .replace(/^.*[\/\\]/, "")
          .replace(/\.(txt|md)$/i, "")
          .slice(0, 160)
          .trim() || "Imported document";
      await pool.query(
        "INSERT INTO documents(id,title,content,preview,owner_id) VALUES($1,$2,$3,$4,$5)",
        [id, title, normalized.content, normalized.preview, res.locals.userId],
      );
      res
        .status(201)
        .json((await pool.query(selection + " WHERE d.id=$1", [id])).rows[0]);
    },
  );
  app.use(express.json({ limit: "4mb" }));
  app.get("/api/documents", async (_req, res) => {
    const result = await pool.query(
      `SELECT d.id,d.title,d.preview,d.owner_id AS "ownerId",u.name AS "ownerName",d.version,d.updated_at AS "updatedAt" FROM documents d JOIN users u ON u.id=d.owner_id WHERE d.owner_id=$1 OR EXISTS(SELECT 1 FROM document_shares s WHERE s.document_id=d.id AND s.user_id=$1) ORDER BY d.updated_at DESC,d.id`,
      [res.locals.userId],
    );
    res.json(result.rows);
  });
  app.post("/api/documents", async (req, res) => {
    const { title } = z.object({ title: titleSchema }).strict().parse(req.body);
    const id = randomUUID();
    await pool.query(
      "INSERT INTO documents(id,title,content,owner_id) VALUES($1,$2,$3,$4)",
      [
        id,
        title,
        { type: "doc", content: [{ type: "paragraph" }] },
        res.locals.userId,
      ],
    );
    res
      .status(201)
      .json((await pool.query(selection + " WHERE d.id=$1", [id])).rows[0]);
  });
  // Return the same 404 for inaccessible and missing documents to avoid revealing existence.
  app.use("/api/documents/:id", async (req, res, next) => {
    const id = uuid.parse(req.params.id);
    const result = await pool.query(
      selection +
        ` WHERE d.id=$1 AND (d.owner_id=$2 OR EXISTS(SELECT 1 FROM document_shares s WHERE s.document_id=d.id AND s.user_id=$2))`,
      [id, res.locals.userId],
    );
    if (!result.rowCount)
      throw new HttpError(
        404,
        "Document not found or not shared with this demo user.",
      );
    res.locals.document = result.rows[0];
    next();
  });
  app.get("/api/documents/:id", (_req, res) => {
    res.json(res.locals.document);
  });
  app.put("/api/documents/:id", async (req, res) => {
    const body = z
      .object({
        title: titleSchema,
        content: z.unknown(),
        version: z.number().int().positive().max(2147483646),
      })
      .strict()
      .parse(req.body);
    const normalized = contentInput(body.content);
    // One conditional UPDATE ensures simultaneous writes cannot silently overwrite each other.
    const result = await pool.query(
      `UPDATE documents SET title=$1, content=$2, preview=$3, version=version+1, updated_at=NOW() WHERE id=$4 AND version=$5 RETURNING id, title, content, preview, owner_id AS "ownerId", version, updated_at AS "updatedAt"`,
      [
        body.title,
        normalized.content,
        normalized.preview,
        res.locals.document.id,
        body.version,
      ],
    );
    if (!result.rowCount)
      throw new HttpError(
        409,
        "Someone saved a newer version. Your edits are kept here. Copy your work, then reload the latest version.",
      );
    res.json({ ...result.rows[0], ownerName: res.locals.document.ownerName });
  });
  app.use("/api/documents/:id/shares", (_req, res, next) => {
    if (res.locals.document.ownerId !== res.locals.userId)
      throw new HttpError(403, "Only the owner can manage sharing.");
    next();
  });
  app.get("/api/documents/:id/shares", async (_req, res) => {
    res.json(
      (
        await pool.query(
          "SELECT u.id,u.name,u.email FROM document_shares s JOIN users u ON u.id=s.user_id WHERE s.document_id=$1 ORDER BY u.name",
          [res.locals.document.id],
        )
      ).rows,
    );
  });
  app.post("/api/documents/:id/shares", async (req, res) => {
    const { userId } = z.object({ userId: uuid }).strict().parse(req.body);
    if (userId === res.locals.userId)
      throw new HttpError(400, "The owner already has access.");
    if (
      !(await pool.query("SELECT id FROM users WHERE id=$1", [userId])).rowCount
    )
      throw new HttpError(400, "The selected demo user does not exist.");
    const result = await pool.query(
      "INSERT INTO document_shares(document_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING user_id",
      [res.locals.document.id, userId],
    );
    res
      .status(result.rowCount ? 201 : 200)
      .json({
        message: result.rowCount
          ? "Document shared. They can now edit it."
          : "This user already has access.",
      });
  });
  app.use("/api", (_req, _res, next) =>
    next(new HttpError(404, "API route not found.")),
  );
  if (options.staticDir) {
    app.use(express.static(options.staticDir));
    app.get("/{*path}", (_req, res) =>
      res.sendFile(path.join(options.staticDir!, "index.html")),
    );
  }
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error instanceof z.ZodError) {
        res
          .status(400)
          .json({
            error: error.issues
              .map((x) => `${x.path.join(".") || "Input"}: ${x.message}`)
              .join("; "),
          });
        return;
      }
      const status = (error as { status?: number }).status;
      if (status === 413) {
        res
          .status(413)
          .json({
            error: "File or request too large. Imports are limited to 1 MiB.",
          });
        return;
      }
      if (status === 400) {
        res.status(400).json({ error: "Malformed request body." });
        return;
      }
      console.error(
        "API request failed:",
        error instanceof Error ? error.name : "Unknown error",
      );
      res
        .status(500)
        .json({
          error:
            "Unable to complete the request. Check the server and database, then try again.",
        });
    },
  );
  return app;
}
