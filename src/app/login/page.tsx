import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { isSafeInternalRedirect, isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginClient } from "@/components/auth/LoginClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign up or sign in to Dear Localhost with Google or email to vote, comment, bookmark threads, and earn reputation.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: {
    next?: string;
    mode?: string;
    error?: string;
    error_description?: string;
  };
}) {
  const nextPath = isSafeInternalRedirect(searchParams?.next);
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect(nextPath);
    }
  }

  const initialMode =
    searchParams?.mode === "signup"
      ? "signup"
      : searchParams?.mode === "magic"
        ? "magic"
        : "signin";

  const initialError = searchParams?.error_description || searchParams?.error;

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
      <LoginClient
        configured={configured}
        nextPath={nextPath}
        initialMode={initialMode}
        initialError={initialError}
      />
    </div>
  );
}
