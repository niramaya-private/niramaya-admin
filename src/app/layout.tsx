import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/Auth";
import { ToastProvider } from "@/components/ui";

export const metadata: Metadata = { title: "Niramaya admin", description: "Clinic management console. Decision support only, synthetic data only.", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ToastProvider><AuthProvider>{children}</AuthProvider></ToastProvider></body>
    </html>
  );
}
