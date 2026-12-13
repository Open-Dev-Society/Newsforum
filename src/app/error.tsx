"use client";

import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
      <h1 className="font-display text-3xl font-extrabold text-ink">
        Something tripped up
      </h1>
      <p className="text-sm text-muted">{error.message || "Unexpected error."}</p>
      <div className="flex justify-center gap-3">
        <button
          onClick={reset}
          className="px-5 py-2.5 rounded-full bg-flame text-white text-xs font-semibold"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-full border border-strong text-xs font-semibold text-ink"
        >
          Back Home
        </Link>
      </div>
    </div>
  );
}
