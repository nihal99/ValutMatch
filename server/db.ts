import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../shared/schema.js";
import * as dotenv from "dotenv";
import path from "path";
import { getProjectRoot } from "./utils/paths.js";

dotenv.config({ path: path.join(getProjectRoot(), ".env") });

const connectionString =
  process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/vaultmatch";

export const pool = new pg.Pool({
  connectionString,
});

export const db = drizzle(pool, { schema });
