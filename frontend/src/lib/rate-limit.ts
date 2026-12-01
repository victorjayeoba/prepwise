import mongoose, { Schema } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  answer: { max: 60, windowMs: HOUR, error: "You've submitted a lot of answers. Please wait a bit and try again." },
  tts: { max: 150, windowMs: HOUR, error: "Too many voice requests. Please wait a bit and try again." },
  simliToken: { max: 10, windowMs: HOUR, error: "Too many avatar sessions started. Please try again later." },
  signin: { max: 10, windowMs: 15 * MINUTE, error: "Too many sign-in attempts. Please try again in a few minutes." },
  signup: { max: 5, windowMs: HOUR, error: "Too many sign-up attempts. Please try again later." },
} as const;

// ponytail: fixed-window counters in Mongo (TTL-expired) — allows up to 2x `max` across a window boundary.
// Move to a sliding window, or Redis, if that burst or the extra DB write per request ever matters.
const RateLimit =
  mongoose.models.RateLimit ||
  mongoose.model(
    "RateLimit",
    new Schema(
      {
        _id: { type: String }, // `${kind}:${who}:${windowStart}`
        count: { type: Number }, // no default: it would clash with $inc on upsert
        expiresAt: { type: Date, expires: 0 }, // TTL index: Mongo deletes the doc once the window is over
      },
      { versionKey: false }
    )
  );

/** Returns a 429 response when `who` is over the limit for `kind`, otherwise null. */
export async function rateLimit(kind: keyof typeof RATE_LIMITS, who: string) {
  const { max, windowMs, error } = RATE_LIMITS[kind];
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const windowEnd = windowStart + windowMs;

  await connectDB();
  const doc = await RateLimit.findOneAndUpdate(
    { _id: `${kind}:${who}:${windowStart}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowEnd) } },
    { upsert: true, returnDocument: "after" }
  ).lean<{ count: number }>();

  if ((doc?.count ?? 0) <= max) return null;
  return NextResponse.json(
    { error },
    { status: 429, headers: { "Retry-After": String(Math.ceil((windowEnd - Date.now()) / 1000)) } }
  );
}

/** Client IP: first hop of x-forwarded-for (set by the hosting proxy). */
export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.ip || "unknown";
}
