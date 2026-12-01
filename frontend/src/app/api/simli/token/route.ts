import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth-guard";
import { rateLimit } from "@/lib/rate-limit";
import { SIMLI_FACE_ID } from "@/lib/constants";

export const dynamic = "force-dynamic";

// Any client-supplied faceId is ignored: the face is fixed server-side.
export async function POST() {
  try {
    const auth = await withAuth();
    if (auth.error) return auth.error;

    const limited = await rateLimit("simliToken", auth.userId);
    if (limited) return limited;

    const apiKey = process.env.SIMLI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Avatar service is not configured" },
        { status: 500 }
      );
    }

    const res = await fetch("https://api.simli.ai/compose/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-simli-api-key": apiKey,
      },
      body: JSON.stringify({
        faceId: SIMLI_FACE_ID,
        handleSilence: true,
        maxSessionLength: 3600,
        maxIdleTime: 300,
      }),
    });

    if (!res.ok) {
      // Log Simli's body server-side only; it never reaches the client.
      console.error("Simli token error:", res.status, await res.text());
      return NextResponse.json(
        { error: "Failed to create Simli session" },
        { status: 502 }
      );
    }

    return NextResponse.json(await res.json());
  } catch (error) {
    console.error("Simli token error:", error);
    return NextResponse.json(
      { error: "Failed to create Simli session" },
      { status: 500 }
    );
  }
}
