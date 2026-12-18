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
      <h1 className="page-title">We couldn’t load this page</h1>
      <p className="text-sm text-muted">{error.message || "Unexpected error."}</p>
      <div className="flex justify-center gap-3">
        <button onClick={reset} className="primary-button">
          Try again
        </button>
        <Link href="/" className="choice">
          Back home
        </Link>
      </div>
    </div>
  );
}
