"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

function join(hash?: string) {
  const next = location.pathname + location.search + (hash ?? location.hash);
  location.assign("/login?mode=signup&next=" + encodeURIComponent(next));
  return false;
}

const MemberContext = createContext<{
  username: string | null;
  requireLogin: (hash?: string) => boolean;
}>({
  username: null,
  requireLogin: join,
});

export function MemberProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null);
  const path = usePathname();
  useEffect(() => {
    const controller = new AbortController();
    function check() {
      fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => setUsername(data?.user?.username ?? null))
        .catch(() => {
          if (!controller.signal.aborted) setUsername(null);
        });
    }
    check();
    window.addEventListener("focus", check);
    return () => {
      controller.abort();
      window.removeEventListener("focus", check);
    };
  }, [path]);
  const requireLogin = useCallback((hash?: string) => !!username || join(hash), [username]);
  return (
    <MemberContext.Provider value={{ username, requireLogin }}>{children}</MemberContext.Provider>
  );
}

export const useMember = () => useContext(MemberContext);

export async function memberFetch(path: string, options: RequestInit) {
  const response = await fetch(path, options);
  if (response.status === 401) join();
  return response;
}
