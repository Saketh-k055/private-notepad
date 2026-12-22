import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import pg from "pg";

const { Pool } = pg;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL is missing. Add it to .env.local before running npm run db:setup.");
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  max: 1,
  ssl: process.env.DATABASE_SSL === "true"
    ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" }
    : undefined
});

try {
  const schema = await readFile(resolve(process.cwd(), "database/schema.sql"), "utf8");
  await pool.query(schema);
  console.log("QuietPad PostgreSQL table is ready.");
} catch (error) {
  console.error("Could not initialize the QuietPad database.");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
