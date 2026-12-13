import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        "surface-2": "var(--bg-surface-2)",
        ink: "var(--text-ink)",
        muted: "var(--text-muted)",
        subtle: "var(--text-subtle)",
        line: "var(--border-line)",
        "line-strong": "var(--border-strong)",
        flame: "var(--accent)",
        "flame-soft": "var(--accent-soft)",
        "delta-up": "var(--delta-up)",
        "delta-down": "var(--delta-down)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Bricolage Grotesque", "Inter", "ui-sans-serif", "sans-serif"],
        serif: ["Newsreader", "Georgia", "Cambria", "serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        wire: "0 1px 3px rgba(20, 20, 19, 0.05)",
        sheet: "0 20px 44px -14px rgba(20, 20, 19, 0.18)",
        card: "0 14px 30px -10px rgba(20, 20, 19, 0.14)",
      },
    },
  },
  plugins: [],
};

export default config;
