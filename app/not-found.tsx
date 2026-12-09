import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/shell/brand";
import { buttonStyles } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <Brand />
      <p className="mt-12 text-xs font-semibold uppercase tracking-[0.18em] text-accent">404</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
        This page hasn’t evolved yet.
      </h1>
      <p className="mt-4 max-w-md leading-relaxed text-ink-muted">
        The address may be mistyped, or the page may not exist. Head back to your workspace to
        continue.
      </p>
      <Link href="/" className={buttonStyles("primary", "md", "mt-8")}>
        Go to Overview
      </Link>
    </main>
  );
}
