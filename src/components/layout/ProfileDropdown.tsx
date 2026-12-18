"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Activity, Bookmark, Cable, LogOut, Plus } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export function ProfileDropdown({
  user,
  open,
  onToggle,
  onClose,
  onPost,
}: {
  user: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onPost: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) onClose();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        trigger.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, onClose]);

  async function signOut() {
    setError(false);
    setBusy(true);
    try {
      const response = await fetch("/api/auth/signout", { method: "POST" });
      if (!response.ok) throw new Error();
      location.replace("/");
    } catch {
      setError(true);
      setBusy(false);
    }
  }
  return (
    <div ref={root} className="profile-anchor">
      <button
        ref={trigger}
        className="reader-avatar"
        aria-label={`Profile for @${user}`}
        aria-expanded={open}
        aria-controls={open ? "reader-options" : undefined}
        onClick={onToggle}
      >
        {user[0].toUpperCase()}
      </button>
      {open && (
        <div id="reader-options" className="profile-dropdown">
          <p className="profile-heading" title={`@${user}`}>
            @{user}
          </p>
          <div className="profile-links">
            <Link href="/saved" onClick={onClose}>
              <Bookmark />
              Saved stories
            </Link>
            <button
              onClick={() => {
                trigger.current?.focus({ preventScroll: true });
                onPost();
              }}
            >
              <Plus />
              New post
            </button>
            <Link href="/agents" onClick={onClose}>
              <Cable />
              Connect your agent
            </Link>
            <Link href="/markets" onClick={onClose}>
              <Activity />
              Markets
            </Link>
          </div>
          <div className="profile-links">
            <ThemeToggle />
            <button onClick={signOut} disabled={busy}>
              <LogOut />
              {busy ? "Signing out…" : "Sign out"}
            </button>
            {error && (
              <p className="px-3 py-2 text-sm text-delta-down" role="alert">
                Couldn’t sign out. Please try again.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
