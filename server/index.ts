import "dotenv/config";
import path from "node:path";
import { createApp } from "./app.js";
import { createPool } from "./db.js";
const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be a valid port.");
if (process.env.NODE_ENV === "production" && !process.env.FRONTEND_ORIGIN)
  throw new Error("Set FRONTEND_ORIGIN for production.");
const pool = createPool();
pool.on("error", () => console.error("Idle database connection failed."));
const app = createApp(pool, {
  origin: process.env.FRONTEND_ORIGIN,
  staticDir:
    process.env.NODE_ENV === "production"
      ? path.resolve("dist/client")
      : undefined,
});
const server = app.listen(port, "0.0.0.0", () =>
  console.log(`Folio API listening on http://localhost:${port}`),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  });
