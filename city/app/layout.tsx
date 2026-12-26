import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { ConsoleEnvironment } from "@/components/console/environment";
import "./globals.css";

/* The same type voices as the engine, from the same files (app/_fonts, SIL Open Font License 1.1). */
const sans = localFont({ src: "../../app/_fonts/instrument-sans-latin-wght-normal.woff2", weight: "400 700", variable: "--dna-font-sans", display: "swap" });
const serif = localFont({
  src: [
    { path: "../../app/_fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500" },
    { path: "../../app/_fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--dna-font-serif",
  display: "swap",
});
const mono = localFont({ src: "../../app/_fonts/jetbrains-mono-latin-wght-normal.woff2", weight: "100 800", variable: "--dna-font-mono", display: "swap" });

export const metadata: Metadata = {
  title: { template: "%s · Evo Engine", default: "Evo Engine" },
  description: "A place for your life and your work.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#e6e0d4", colorScheme: "light" };

/* Every page depends on who is asking, and each carries its own security nonce. */
export const dynamic = "force-dynamic";

export default function CityLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full">
        <div className="dna">
          <ConsoleEnvironment />
          {children}
        </div>
      </body>
    </html>
  );
}
