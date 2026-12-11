import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Doto, Geist, Geist_Mono, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { TRANSLUCENCY_BOOT_SCRIPT } from "@/components/console/translucency";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/*
 * The four Console 2050 type voices (all SIL Open Font License 1.1), self-hosted by
 * next/font: no runtime CDN. Doto, the dot-matrix voice, is for the Companion Module
 * and the start-up ritual only. Geist stays for screens that have not moved over yet.
 */
const dnaSans = Instrument_Sans({ subsets: ["latin"], variable: "--dna-font-sans", display: "swap" });
const dnaSerif = Cormorant_Garamond({ subsets: ["latin"], variable: "--dna-font-serif", weight: ["500", "600"], display: "swap" });
const dnaMono = JetBrains_Mono({ subsets: ["latin"], variable: "--dna-font-mono", display: "swap" });
const dnaDot = Doto({ subsets: ["latin"], variable: "--dna-font-dot", axes: ["ROND"], display: "swap" });

export const metadata: Metadata = {
  title: {
    template: "%s · Evolution Engine",
    default: "Evolution Engine",
  },
  description:
    "Evolution Engine turns human objectives into real-world execution — an open, policy-governed workspace for connected apps and AI agent teams.",
  applicationName: "Evolution Engine",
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
