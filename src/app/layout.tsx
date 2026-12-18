import { MemberProvider } from "@/components/auth/MemberProvider";
import type { Metadata } from "next";
import "./globals.css";
import "./community.css";
import { SITE_CONFIG } from "@/lib/constants";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_CONFIG.url),
  title: {
    default: `${SITE_CONFIG.name} — A weekly newsletter for open-source developers`,
    template: `%s · ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  alternates: {
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem('newsforum-theme') || localStorage.getItem('openforum-theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-ink font-sans antialiased">
        <MemberProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </MemberProvider>
      </body>
    </html>
  );
}
