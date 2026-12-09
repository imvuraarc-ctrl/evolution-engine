"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function WorkspaceError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  // In production, server error messages are replaced by a digest, so no
  // sensitive details are shown here.
  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-lg flex-col items-center rounded-2xl bg-surface px-6 py-14 text-center shadow-card ring-1 ring-inset ring-line"
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <Icon name="shield" className="size-6" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">
        This page could not be displayed. Your workspace is unaffected — try again, or return to
        the overview.
      </p>
      {digest ? (
        <p className="mt-3 font-mono text-xs text-ink-subtle">Reference: {digest}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/" className={buttonStyles("secondary")}>
          Go to Overview
        </Link>
      </div>
    </div>
  );
}
