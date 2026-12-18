"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("newsforum-theme", dark ? "dark" : "light");
    } catch {}
  }
  return (
    <button type="button" className="theme-option" onClick={toggle}>
      <Moon aria-hidden className="dark:hidden" size={17} />
      <Sun aria-hidden className="hidden dark:block" size={17} />
      <span className="dark:hidden">Dark mode</span>
      <span className="hidden dark:inline">Light mode</span>
    </button>
  );
}
