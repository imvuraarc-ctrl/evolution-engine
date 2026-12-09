"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const tabs = [
  { href: "/agents", label: "Headquarters", match: (p: string) => p === "/agents" || /^\/agents\/(?!tasks|coordination)/.test(p) },
  { href: "/agents/tasks", label: "Tasks", match: (p: string) => p.startsWith("/agents/tasks") },
  { href: "/agents/coordination", label: "Coordination", match: (p: string) => p.startsWith("/agents/coordination") },
] as const;

/** Section navigation within Agent Headquarters. */
export function HqTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Agent Headquarters" className="mb-8 overflow-x-auto">
      <ul className="inline-flex gap-1 rounded-xl bg-surface p-1 shadow-card ring-1 ring-inset ring-line">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                  active ? "bg-accent-soft text-accent-strong" : "text-ink-muted hover:bg-surface-tint hover:text-ink",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function HqTabsFallback() {
  return <div className="mb-8 h-11 w-80 max-w-full animate-pulse rounded-xl bg-surface ring-1 ring-inset ring-line" />;
}
