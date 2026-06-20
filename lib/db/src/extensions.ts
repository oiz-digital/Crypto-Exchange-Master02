import { pool } from "./index.js";
import { sql } from "drizzle-orm";
import { db } from "./index.js";

/**
 * Ensures required PostgreSQL extensions are installed.
 * Safe to call multiple times — all statements use IF NOT EXISTS.
 *
 * Extensions:
 *   pgcrypto     — gen_random_uuid(), gen_random_bytes(), crypt(), digest()
 *   uuid-ossp    — uuid_generate_v4() (legacy compat, most apps use pgcrypto)
 */
export async function ensureExtensions(): Promise<void> {
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS "pgcrypto" SCHEMA public`);
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS "uuid-ossp" SCHEMA public`);
  console.log("✔  PostgreSQL extensions: pgcrypto, uuid-ossp");
}
