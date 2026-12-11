import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Cormorant_Garamond, Doto, Instrument_Sans, JetBrains_Mono } from "next/font/google";

/*
 * The four type voices (all SIL Open Font License 1.1). Doto, the dot-matrix
 * voice, is for the Companion Module and the start-up ritual only. next/font downloads
 * them once at build time and the app serves them itself: no runtime CDN.
 * They are loaded here only, so no other page downloads them yet.
 */
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--dna-font-sans", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], variable: "--dna-font-serif", weight: ["500", "600"], display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--dna-font-mono", display: "swap" });
const dot = Doto({ subsets: ["latin"], variable: "--dna-font-dot", axes: ["ROND"], display: "swap" });

export const metadata: Metadata = {
  title: "Design preview",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0d0e11",
  colorScheme: "dark",
};

/** Hidden route for owner review: not in the navigation, no AI or database access. */
export default function DesignPreviewLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${sans.variable} ${serif.variable} ${mono.variable} ${dot.variable} dna dna-surface-base min-h-dvh antialiased`}>{children}</div>
  );
}
