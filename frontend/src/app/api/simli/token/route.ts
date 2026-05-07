import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SIMLI_API_KEY = process.env.SIMLI_API_KEY;

export async function POST(req: NextRequest) {
  if (!SIMLI_API_KEY) {
    return NextResponse.json(
      { error: "Simli API key not configured" },
      { status: 500 }
    );
  }

  try {
    const { faceId } = await req.json();

    const res = await fetch("https://api.simli.ai/compose/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-simli-api-key": SIMLI_API_KEY,
      },
      body: JSON.stringify({
        faceId: faceId || "afdb6a3e-3939-40aa-92df-01604c23101c",
        handleSilence: true,
        maxSessionLength: 3600,
        maxIdleTime: 300,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error("Simli token error:", res.status, text);
      return NextResponse.json(
        { error: "Failed to create Simli session", details: text, status: res.status },
        { status: 500 }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Simli token error:", error);
    return NextResponse.json(
      { error: "Failed to create Simli session" },
      { status: 500 }
    );
  }
}
