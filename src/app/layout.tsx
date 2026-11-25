import type { Metadata } from "next";
import { Fraunces, Inter, JetBrains_Mono, Noto_Sans_Devanagari, Noto_Sans_Malayalam, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/Auth";
import { ToastProvider } from "@/components/ui";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" });
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], preload: false, variable: "--font-devanagari" });
const malayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], preload: false, variable: "--font-malayalam" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], preload: false, variable: "--font-tamil" });

export const metadata: Metadata = { title: "Niramaya admin", description: "Clinic management console. Decision support only, synthetic data only.", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable} ${mono.variable} ${devanagari.variable} ${malayalam.variable} ${tamil.variable}`}>
      <body><ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider></body>
    </html>
  );
}
