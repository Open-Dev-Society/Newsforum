import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--rgb-canvas) / <alpha-value>)",
        surface: "rgb(var(--rgb-surface) / <alpha-value>)",
        "surface-2": "rgb(var(--rgb-surface-2) / <alpha-value>)",
        ink: "rgb(var(--rgb-ink) / <alpha-value>)",
        muted: "rgb(var(--rgb-muted) / <alpha-value>)",
        subtle: "rgb(var(--rgb-subtle) / <alpha-value>)",
        line: "rgb(var(--rgb-line) / <alpha-value>)",
        "line-strong": "rgb(var(--rgb-line-strong) / <alpha-value>)",
        flame: "rgb(var(--rgb-accent) / <alpha-value>)",
        "flame-soft": "var(--accent-soft)",
        "delta-up": "rgb(var(--rgb-delta-up) / <alpha-value>)",
        "delta-down": "rgb(var(--rgb-delta-down) / <alpha-value>)",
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
