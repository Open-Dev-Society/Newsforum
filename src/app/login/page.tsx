import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { isSafeInternalRedirect, isSupabaseConfigured } from "@/lib/supabase/config";
import { LoginClient } from "@/components/auth/LoginClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Kyber to vote, comment, bookmark threads, and earn reputation.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string };
}) {
  const nextPath = isSafeInternalRedirect(searchParams?.next);
  const configured = isSupabaseConfigured();

  if (configured) {
    const user = await getAuthenticatedUser();
    if (user) {
      redirect(nextPath);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
      <LoginClient
        configured={configured}
        nextPath={nextPath}
        initialError={searchParams?.error}
      />
    </div>
  );
}
