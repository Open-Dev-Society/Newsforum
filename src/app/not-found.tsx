import { SITE_CONFIG } from "@/lib/constants";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-28 text-center space-y-4">
      <span className="inline-flex px-3 py-1 rounded-full bg-flame-soft text-flame text-xs font-mono font-bold">
        404
      </span>
      <h1 className="page-title">Page not found</h1>
      <p className="text-sm text-muted">This page may have moved or been removed.</p>
      <Link href="/" className="primary-button">
        Back to {SITE_CONFIG.name}
      </Link>
    </div>
  );
}
