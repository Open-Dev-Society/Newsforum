import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

export const READER_COOKIE_NAME = "of_reader_id";

export function getReaderIdFromCookies(): string | undefined {
  try {
    return cookies().get(READER_COOKIE_NAME)?.value;
  } catch {
    return undefined;
  }
}

export function getOrCreateReaderId(): { readerId: string; isNew: boolean } {
  const existing = getReaderIdFromCookies();
  if (existing && /^[a-zA-Z0-9_-]{12,64}$/.test(existing)) {
    return { readerId: existing, isNew: false };
  }
  return { readerId: crypto.randomUUID(), isNew: true };
}

export function attachReaderCookie(
  response: NextResponse,
  readerId: string,
  isNew: boolean
): NextResponse {
  if (!isNew) return response;
  const isHttpsSite = Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"));
  response.cookies.set(READER_COOKIE_NAME, readerId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && isHttpsSite,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}
