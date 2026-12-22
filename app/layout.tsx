import type { Metadata, Viewport } from "next";
import { TRANSLUCENCY_BOOT_SCRIPT } from "@/components/console/translucency";
import "./globals.css";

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
      className="h-full antialiased"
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
