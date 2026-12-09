import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Suspense fallbacks shown while workspace data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-xl bg-line/70", className)} />;
}

export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function CardGridSkeleton({ count = 3, label = "Loading…" }: { count?: number; label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="space-y-4 rounded-2xl bg-surface p-6 ring-1 ring-inset ring-line">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-1.5 w-full" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function ListSkeleton({ rows = 4, label = "Loading…" }: { rows?: number; label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="space-y-5 rounded-2xl bg-surface p-6 ring-1 ring-inset ring-line md:p-7">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3.5 w-4/5" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function FormSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <LoadingRegion label={label}>
      <div className="space-y-5 rounded-2xl bg-surface p-6 ring-1 ring-inset ring-line md:p-7">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-11 w-1/2" />
      </div>
    </LoadingRegion>
  );
}
