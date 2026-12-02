import { createPool, migration, seed } from "../server/db.js";
const pool = createPool();
try {
  if (process.argv[2] === "init") {
    await pool.query(migration);
    console.log("Database schema initialized.");
  } else if (process.argv[2] === "seed") {
    await seed(pool);
    console.log(
      "Three demo users and welcome document seeded (existing records preserved).",
    );
  } else throw new Error("Use npm run db:init or npm run db:seed");
} finally {
  await pool.end();
}
