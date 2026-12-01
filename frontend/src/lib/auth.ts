import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const TOKEN_NAME = "token";
let warnedShortSecret = false;

/** Read lazily so imports (and `next build`) never throw; fails loudly on first real use. */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  if (secret.length < 32 && !warnedShortSecret) {
    warnedShortSecret = true;
    console.warn("JWT_SECRET is shorter than 32 characters; use a long random value.");
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(payload: { userId: string; email: string }) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string) {
  const secret = getJwtSecret(); // a missing secret is a config error, not an invalid token
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as { userId: string; email: string };
  } catch {
    return null;
  }
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(TOKEN_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });
}

export async function getAuthCookie() {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_NAME)?.value;
}

export async function removeAuthCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(TOKEN_NAME);
}
