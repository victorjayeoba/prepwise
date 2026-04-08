/**
 * MongoDB Connection Utility
 *
 * This function connects to the database using Mongoose.
 * It uses a global cache to avoid creating multiple connections
 * during development (hot reloads) and across API requests.
 *
 * How it works:
 * - `cached.mbongoose.conn` stores the active database connection
 * - `cached.mongoose.promise` stores the ongoing connection attempt
 *
 * On first call:
 * - A new connection is created and stored
 *
 * On subsequent calls:
 * - The existing connection is reused (no new connection is made)
 *
 * This prevents:
 * - Multiple database connections
 * - Performance issues
 * - "Too many connections" errors
 *
 * Designed for use in Next.js API routes and server components.
 */
import mongoose from "mongoose";
import dns from "node:dns/promises";
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error(
    "Please define the MONGODB_URI environment variable in .env.local",
  );
}

let cached = global as typeof globalThis & {
  mongoose: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
  };
};

if (!cached.mongoose) {
  cached.mongoose = { conn: null, promise: null };
}

export async function connectDB() {
  if (cached.mongoose.conn) {
    return cached.mongoose.conn;
  }

  if (!cached.mongoose.promise) {
    cached.mongoose.promise = mongoose.connect(MONGODB_URI);
  }

  cached.mongoose.conn = await cached.mongoose.promise;
  return cached.mongoose.conn;
}
