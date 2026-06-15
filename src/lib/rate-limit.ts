import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

interface RateLimitInfo {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitInfo>();

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, info] of rateLimitMap.entries()) {
    if (now > info.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 60000); // Clean up every minute

export function rateLimit(
  key: string,
  maxRequests: number = 100,
  windowMs: number = 60000
): { allowed: boolean; remaining: number; resetTime: number } {
  const now = Date.now();
  const info = rateLimitMap.get(key);

  if (!info || now > info.resetTime) {
    rateLimitMap.set(key, {
      count: 1,
      resetTime: now + windowMs,
    });
    return {
      allowed: true,
      remaining: maxRequests - 1,
      resetTime: now + windowMs,
    };
  }

  if (info.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: info.resetTime,
    };
  }

  info.count += 1;
  return {
    allowed: true,
    remaining: maxRequests - info.count,
    resetTime: info.resetTime,
  };
}

export function rateLimitMiddleware(
  req: NextRequest,
  maxRequests: number = 100,
  windowMs: number = 60000
) {
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  const path = req.nextUrl.pathname;
  const key = `${ip}:${path}`;

  const { allowed, remaining, resetTime } = rateLimit(key, maxRequests, windowMs);

  if (!allowed) {
    return new NextResponse("Too Many Requests", {
      status: 429,
      headers: {
        "X-RateLimit-Limit": maxRequests.toString(),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": resetTime.toString(),
        "Retry-After": Math.ceil((resetTime - Date.now()) / 1000).toString(),
      },
    });
  }

  // We return the headers so the caller can append them to their response
  const headers = new Headers();
  headers.set("X-RateLimit-Limit", maxRequests.toString());
  headers.set("X-RateLimit-Remaining", remaining.toString());
  headers.set("X-RateLimit-Reset", resetTime.toString());

  return headers;
}
