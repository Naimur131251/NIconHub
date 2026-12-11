import { MongoClient, type Db } from "mongodb";

/**
 * MongoDB connection for accounts + cloud sync (Phase 4).
 *
 * Configuration is optional: without MONGODB_URI (and BETTER_AUTH_SECRET)
 * the site runs exactly as before, as guest-only. Nothing here connects
 * at import/build time — the client is created lazily on first use.
 */

export function isAuthConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.BETTER_AUTH_SECRET);
}

/** Database name from the URI path, or "niconhub_db" when the URI has none. */
export function databaseName(): string {
  const uri = process.env.MONGODB_URI ?? "";
  try {
    const name = new URL(uri).pathname.replace(/^\//, "");
    if (name) return decodeURIComponent(name);
  } catch {
    /* fall through to default */
  }
  return "niconhub_db";
}

const globalCache = globalThis as typeof globalThis & {
  _niconhubMongoClient?: MongoClient;
};

export function getDb(): Db {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!globalCache._niconhubMongoClient) {
    globalCache._niconhubMongoClient = new MongoClient(uri, {
      maxPoolSize: 10,
      maxIdleTimeMS: 60_000,
      serverSelectionTimeoutMS: 15_000,
    });
  }
  return globalCache._niconhubMongoClient.db(databaseName());
}
