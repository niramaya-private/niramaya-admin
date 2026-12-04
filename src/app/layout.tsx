import type { Metadata } from "next";
import { Noto_Sans_Devanagari } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";
import { serif } from "@/components/landing/fonts";
import { Providers } from "./providers";

// Self-hosted at build time: no runtime request, no layout shift, text never invisible while loading.
// Geist is the body face, Fraunces the page titles (shared with the doctor app), Noto carries Devanagari for Hindi.
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", display: "swap" });

const TITLE = "Niramaya Admin";
const DESCRIPTION = "Clinic management console: approvals, devices and the audit trail.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nirmaya-admin.omrajpal.in"),
  title: { default: TITLE, template: "%s · Niramaya Admin" },
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: "Niramaya", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${GeistSans.variable} ${GeistMono.variable} ${devanagari.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
