import { attachDatabasePool } from "@vercel/functions";
import { createApp } from "../server/app.js";
import { createPool } from "../server/db.js";
// One pool per warm function instance, backed by Neon's pooled connection URL.
const pool = createPool();
pool.on("error", () => console.error("Idle database connection failed."));
attachDatabasePool(pool);
const origin =
  process.env.FRONTEND_ORIGIN ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined);
// Export the app; do not bind a port or write files inside a Vercel Function.
export default createApp(pool, { origin });
