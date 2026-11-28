import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "./schema";

// One Postgres schema, two drivers. With DATABASE_URL set (Neon) the app talks
// to a real server; without it PGlite runs Postgres inside the Node process
// and keeps its files under .data/pglite (gitignored). Tests ask for memory.

export type PgliteDb = PgliteDatabase<typeof schema> & { $client: PGlite };
export type Db = PgliteDatabase<typeof schema> | NeonHttpDatabase<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");
let instance: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!instance) {
    instance = open().catch((e) => {
      instance = null; // a failed open (locked data dir, bad URL) must not poison every later request
      throw e;
    });
  }
  return instance;
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const db = drizzleNeon({ client: neon(url), schema });
    await migrateNeon(db, { migrationsFolder: MIGRATIONS });
    return db;
  }
  const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite");
  return openPglite(dataDir);
}

/** A fresh, isolated in-memory database (used by tests). */
export function createTestDb(): Promise<PgliteDb> {
  return openPglite("memory://");
}

async function openPglite(dataDir: string): Promise<PgliteDb> {
  if (dataDir !== "memory://") mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite({ client, schema });
  await migratePglite(db, { migrationsFolder: MIGRATIONS });
  if (dataDir !== "memory://") closeOnExit(client);
  return db;
}

// An on-disk PGlite killed mid-write loses its write-ahead log and will not
// open again (seen twice in topic 10). Flush and close on the usual stop
// signals so Ctrl-C and `kill` leave the files consistent.
function closeOnExit(client: PGlite) {
  const stop = (signal: NodeJS.Signals) => {
    client
      .close()
      .catch(() => {})
      .finally(() => process.kill(process.pid, signal));
  };
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.once(sig, stop);
}

export { schema };
