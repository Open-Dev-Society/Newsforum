import { NextResponse } from "next/server";

export async function readJsonBody<T = Record<string, unknown>>(
  request: Request
): Promise<T | null> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function internalError(context: string, err: unknown, message: string) {
  console.error(`[${context}]`, err);
  return NextResponse.json({ error: message }, { status: 500 });
}
