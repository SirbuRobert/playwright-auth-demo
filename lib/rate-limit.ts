import type { NextRequest } from "next/server";
import { redis } from "./redis";

/** Fixed-window counter; returns false once `limit` hits are exceeded within the window. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const redisKey = `ratelimit:${key}`;
  const hits = await redis().incr(redisKey);
  if (hits === 1) {
    await redis().expire(redisKey, windowSeconds);
  }
  return hits <= limit;
}

export function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "unknown";
}

export const TOO_MANY_REQUESTS = { error: "Too many attempts. Try again later." };
