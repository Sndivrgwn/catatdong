import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      rateLimiter:
        process.env.UPSTASH_REDIS_REST_URL &&
        process.env.UPSTASH_REDIS_REST_TOKEN
          ? "upstash"
          : "memory",
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
