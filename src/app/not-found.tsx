import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-28 text-center space-y-4">
      <span className="inline-flex px-3 py-1 rounded-full bg-flame-soft text-flame text-xs font-mono font-bold">
        404
      </span>
      <h1 className="font-display text-3xl font-extrabold text-ink">
        Story not found
      </h1>
      <p className="text-sm text-muted">
        This Dear Localhost thread or route doesn&apos;t exist anymore.
      </p>
      <Link
        href="/"
        className="inline-flex px-5 py-2.5 rounded-full bg-ink text-surface text-xs font-semibold"
      >
        Back to Dear Localhost
      </Link>
    </div>
  );
}
