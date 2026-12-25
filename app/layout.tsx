import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { TRANSLUCENCY_BOOT_SCRIPT } from "@/components/console/translucency";
import "./globals.css";

/*
 * The fonts ship with the project (app/_fonts, all SIL Open Font License 1.1, licences beside them), so the
 * app builds offline and never asks a font service. The four Console 2050 type voices are the dna* ones;
 * Doto, the dot-matrix voice, is for the Companion Module and the start-up ritual only. Geist stays for
 * screens that have not moved over yet.
 */
const geistSans = localFont({ src: "./_fonts/geist-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-sans" });
const geistMono = localFont({ src: "./_fonts/geist-mono-latin-wght-normal.woff2", weight: "100 900", variable: "--font-geist-mono" });
const dnaSans = localFont({ src: "./_fonts/instrument-sans-latin-wght-normal.woff2", weight: "400 700", variable: "--dna-font-sans", display: "swap" });
const dnaSerif = localFont({
  src: [
    { path: "./_fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500" },
    { path: "./_fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--dna-font-serif",
  display: "swap",
});
const dnaMono = localFont({ src: "./_fonts/jetbrains-mono-latin-wght-normal.woff2", weight: "100 800", variable: "--dna-font-mono", display: "swap" });
const dnaDot = localFont({ src: "./_fonts/doto-latin-full-normal.woff2", weight: "100 900", variable: "--dna-font-dot", display: "swap" });

export const metadata: Metadata = {
  title: {
    template: "%s · Evo Engine",
    default: "Evo Engine",
  },
  description:
    "Evo Engine turns human objectives into real-world execution — an open, policy-governed workspace for connected apps and AI agent teams.",
  applicationName: "Evo Engine",
};

export const viewport: Viewport = {
  themeColor: "#f8f8fc",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${dnaSans.variable} ${dnaSerif.variable} ${dnaMono.variable} ${dnaDot.variable} h-full antialiased`}
      // The translucency level is set before paint by the script below, from this browser's choice.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TRANSLUCENCY_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-canvas text-ink">{children}</body>
    </html>
  );
}
