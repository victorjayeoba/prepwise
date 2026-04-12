import { NextResponse } from "next/server";
import { getAuthCookie, verifyToken } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";

type AuthResult =
  | { userId: string; email: string; error?: never }
  | { error: NextResponse; userId?: never; email?: never };

export async function withAuth(): Promise<AuthResult> {
  const token = await getAuthCookie();
  if (!token) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const payload = await verifyToken(token);
  if (!payload) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  await connectDB();
  return { userId: payload.userId, email: payload.email };
}
