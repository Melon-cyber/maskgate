import "./globals.css";

import type { Metadata, Viewport } from "next";
import { Overpass, Overpass_Mono } from "next/font/google";
import type { ReactNode } from "react";

const sans = Overpass({ subsets: ["latin"], variable: "--font-overpass", display: "swap" });
const mono = Overpass_Mono({
  subsets: ["latin"],
  variable: "--font-overpass-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MaskGate: proof-by-exploit gate for AI-generated code",
  description:
    "Runs a real cross-tenant attack against vulnerable code, applies the patch and attacks again. Secrets are masked before any AI sees the code.",
};

export const viewport: Viewport = { themeColor: "#dfe7ea" };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh font-sans text-base leading-relaxed antialiased">{children}</body>
    </html>
  );
}
