/**
 * Cached Mongoose connection, shared across API requests and dev hot reloads.
 * Never throws at import time, so `next build` works without any env vars.
 */
import mongoose from "mongoose";
import dns from "node:dns/promises";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const g = globalThis as typeof globalThis & { mongoose?: Cache };
const cached: Cache = (g.mongoose ??= { conn: null, promise: null });

export async function connectDB() {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");

    // Some ISPs' DNS resolvers fail the SRV lookups that mongodb+srv:// URIs need.
    // Opt in with DNS_SERVERS="1.1.1.1,8.8.8.8" to use public resolvers instead.
    if (process.env.DNS_SERVERS) {
      dns.setServers(process.env.DNS_SERVERS.split(",").map((s) => s.trim()).filter(Boolean));
    }

    cached.promise = mongoose.connect(uri).catch((err) => {
      cached.promise = null; // let the next request retry instead of caching the failure
      throw err;
    });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
