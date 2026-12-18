import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./config";

export async function createSupabaseServerClient() {
  const { url, anonKey, configured } = getSupabasePublicConfig();
  if (!configured) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  const cookieStore = (await cookies());
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate cookies directly; middleware refreshes sessions.
        }
      },
    },
  });
}

export async function getAuthenticatedUser(): Promise<User | null> {
  if (!getSupabasePublicConfig().configured) return null;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(
  resolveUser: () => Promise<User | null> = getAuthenticatedUser
): Promise<
  { user: User; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  if (!getSupabasePublicConfig().configured) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Authentication service is not configured." },
        { status: 503 }
      ),
    };
  }

  const user = await resolveUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Sign in required to perform this action." },
        { status: 401 }
      ),
    };
  }

  return { user, errorResponse: null };
}
