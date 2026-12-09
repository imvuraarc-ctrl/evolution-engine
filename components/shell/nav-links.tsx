"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { isActivePath, workspaceNav } from "@/lib/navigation";

type NavLinksProps = {
  /** Called after a link is chosen — the mobile drawer uses it to close. */
  onNavigate?: () => void;
};

export function NavLinks({ onNavigate }: NavLinksProps) {
  const pathname = usePathname();
  return <NavList activeHref={pathname} onNavigate={onNavigate} />;
}

/**
 * Server-safe fallback (no active state) shown while the pathname is
 * unknown during prerendering, e.g. on future dynamic routes.
 */
export function NavLinksFallback() {
  return <NavList activeHref={null} />;
}

function NavList({
  activeHref,
  onNavigate,
}: {
  activeHref: string | null;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {workspaceNav.map((item) => {
        const active = activeHref !== null && isActivePath(activeHref, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors duration-150",
                active
                  ? "bg-accent-soft font-semibold text-accent-strong"
                  : "text-ink-muted hover:bg-surface-tint hover:text-ink",
              )}
            >
              <Icon
                name={item.icon}
                className={cn(
                  "size-[1.15rem] shrink-0 transition-colors",
                  active ? "text-accent" : "text-ink-subtle group-hover:text-accent",
                )}
              />
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
