/**
 * Test setup, loaded once before any test file (see package.json:
 * `bun test --preload ./test/setup.ts`).
 *
 * Starts ONE shared in-memory MongoDB for the whole suite and points
 * MONGODB_URI at it before any app module is imported. That matters:
 * the backend keeps one MongoClient per process, configured at import
 * time, so if test files each started their own server the first file
 * to import the app would fix the URI for everyone else and the rest
 * would hang on a dead server.
 *
 * The data directory lives in the repo's (gitignored) .dev folder, not
 * /tmp — on this VM /tmp is a 512 MB tmpfs and a mongod data directory
 * needs ~200 MB. The directory is unique per run; at startup, test data
 * from runs older than a day is pruned, so the folder stops growing by
 * about 300 MB per run. The database is dropped at startup for a clean slate.
 */
import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";

const devDir = join(import.meta.dir, "..", ".dev");
await mkdir(devDir, { recursive: true });

// Prune test data from runs older than a day. Only the mongo-test-*
// and mongo-mem-* directories are test scratch; anything else in
// .dev (for example a hand-started dev database) is left alone.
// A directory younger than a day is never touched, so a test run
// happening at the same time keeps its own data.
const DAY_MS = 24 * 60 * 60 * 1000;
const now = Date.now();
for (const entry of await readdir(devDir).catch(() => [])) {
  if (!entry.startsWith("mongo-test-") && !entry.startsWith("mongo-mem-")) continue;
  const path = join(devDir, entry);
  try {
    const info = await stat(path);
    if (now - info.mtimeMs > DAY_MS) await rm(path, { recursive: true, force: true });
  } catch {
    // A stale directory that cannot be removed is harmless; leave it.
  }
}

const dbPath = join(devDir, `mongo-test-${randomUUID()}`);
await mkdir(dbPath, { recursive: true });

// NOTE: the option is dbPath (capital P); lowercase dbpath is ignored.
const server = await MongoMemoryServer.create({ instance: { dbPath } });

process.env.MONGODB_URI = server.getUri();
process.env.MONGODB_DB = "flowlet_test";

const client = new MongoClient(server.getUri());
await client.connect();
await client.db("flowlet_test").dropDatabase();
await client.close();
