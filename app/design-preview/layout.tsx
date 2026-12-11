import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

// The four type voices are loaded once, in the root layout (app/layout.tsx).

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
    <div className="dna dna-surface-base min-h-dvh antialiased">{children}</div>
  );
}
