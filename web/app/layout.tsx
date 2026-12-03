import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { getServerSession } from "next-auth";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { authOptions, devLoginEnabled, githubEnabled, type TpmSession } from "@/lib/auth";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  title: "Program Intelligence Platform",
  description:
    "AI-native program management. Every fact verified. Read-only for visitors; no account needed.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = (await getServerSession(authOptions())) as TpmSession;
  return (
    <html lang="en">
      <body className={`${inter.variable} ${grotesk.variable} min-h-screen bg-canvas font-sans text-slate-900 antialiased`}>
        <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-slate-900 focus:shadow-lg">
          Skip to content
        </a>
        <SiteHeader login={session?.login ?? null} signIn={githubEnabled() || devLoginEnabled()} />
        <main id="content" tabIndex={-1} className="mx-auto max-w-[1600px] px-4 py-4 focus:outline-none sm:px-6 sm:py-6">
          {children}
        </main>
      </body>
    </html>
  );
}
