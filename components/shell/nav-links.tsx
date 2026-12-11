"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LabIcon } from "@/components/console/lab-icon";
import { Meridian } from "@/components/console/meridian";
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

/**
 * The same seven destinations, labels and order as always, on the ceramic
 * body. The current page sits pressed into the surface and carries the
 * Meridian marker; a press moves a link 1px towards its shadow.
 */
function NavList({ activeHref, onNavigate }: { activeHref: string | null; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {workspaceNav.map((item) => {
        const active = activeHref !== null && isActivePath(activeHref, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-dna-control px-2 py-2.5 text-dna-sm transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px",
                active
                  ? "bg-dna-ceramic-pressed font-medium text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18),inset_-1px_-1px_0_rgb(255_255_255/0.6)]"
                  : "text-dna-titanium-on-ceramic hover:bg-dna-ceramic-raised hover:text-dna-on-ceramic",
              )}
            >
              <span aria-hidden="true" className="flex w-3.5 shrink-0 justify-center">
                {active ? <Meridian size={14} ticks={false} ringTone="graphite" node="graphite" /> : null}
              </span>
              {item.icon === "lab" ? (
                <LabIcon className="size-[18px] shrink-0" />
              ) : (
                <Icon name={item.icon} className="size-[18px] shrink-0" />
              )}
              <span>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
