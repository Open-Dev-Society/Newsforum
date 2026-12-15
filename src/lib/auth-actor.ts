import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { isPostgresConfigured } from "@/db/pg";
import { ensureUserProfile } from "@/db/repositories/helpers";
import { getOrCreateReaderId, getReaderIdFromCookies } from "@/lib/reader";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getAuthenticatedUser } from "@/lib/supabase/server";

/**
 * Resolves the active reader identifier for read queries:
 * - In Supabase/Postgres mode, uses the verified Supabase Auth user UUID (or undefined for public reads).
 * - In offline SQLite mode, falls back to the anonymous `of_reader_id` cookie.
 */
export async function resolveReadActorId(): Promise<string | undefined> {
  if (isSupabaseConfigured() && isPostgresConfigured()) {
    const user = await getAuthenticatedUser();
    return user?.id;
  }
  return getReaderIdFromCookies();
}

export interface WriteActorContext {
  actorId: string;
  isReaderCookieNew: boolean;
  user: User | null;
  profile: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    reputationScore: number;
    rankTier: string;
  } | null;
  errorResponse: NextResponse | null;
}

/**
 * Verifies identity for community mutations (voting, commenting, bookmarking, posting, polls).
 * Enforces Supabase Auth when configured, while keeping SQLite reader-cookie fallback for offline tests.
 */
export async function requireWriteActorContext(): Promise<WriteActorContext> {
  if (isSupabaseConfigured() && isPostgresConfigured()) {
    const user = await getAuthenticatedUser();
    if (!user) {
      return {
        actorId: "",
        isReaderCookieNew: false,
        user: null,
        profile: null,
        errorResponse: NextResponse.json(
          {
            error: "Sign in required to perform this action.",
            requireAuth: true,
          },
          { status: 401 }
        ),
      };
    }
    const profile = await ensureUserProfile(user);
    return {
      actorId: user.id,
      isReaderCookieNew: false,
      user,
      profile,
      errorResponse: null,
    };
  }

  const { readerId, isNew } = getOrCreateReaderId();
  return {
    actorId: readerId,
    isReaderCookieNew: isNew,
    user: null,
    profile: null,
    errorResponse: null,
  };
}
