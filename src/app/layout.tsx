import type { Metadata, Viewport } from "next";
import { Lexend, Readex_Pro, Space_Grotesk } from "next/font/google";
import { PwaBoot } from "@/components/pwa";
import { AppShell } from "@/components/shell";
import { PrefsProvider, prefsBootScript } from "@/lib/store/prefs";
import { StoreProvider } from "@/lib/store/store";
import "./globals.css";

const lexend = Lexend({ variable: "--font-lexend", subsets: ["latin"], weight: ["300", "400", "500", "600"] });
const readex = Readex_Pro({ variable: "--font-readex", subsets: ["arabic", "latin"], weight: ["300", "400", "500", "600"] });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], weight: ["300", "500", "600"] });

export const metadata: Metadata = {
  title: "Game Night · قيم نايت",
  description: "Track games, scores, winners and history for your gatherings — dominoes, chess, cards, trivia and any game you add.",
  applicationName: "Game Night",
  appleWebApp: { capable: true, title: "Game Night", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#130a0d" },
    { media: "(prefers-color-scheme: light)", color: "#faf4f3" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      dir="ltr"
      data-theme="dark"
      suppressHydrationWarning
      className={`${lexend.variable} ${readex.variable} ${grotesk.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: prefsBootScript }} />
      </head>
      <body className="min-h-dvh">
        <PwaBoot />
        <PrefsProvider>
          <StoreProvider>
            <AppShell>{children}</AppShell>
          </StoreProvider>
        </PrefsProvider>
      </body>
    </html>
  );
}
