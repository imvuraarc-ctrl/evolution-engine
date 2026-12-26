"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type Destination = { href: string; label: string; short?: string; icon: IconName };

/** The destinations: a row in the bar, or a tab bar on phones. The current one is pressed in and underlined, not only coloured. */
export function NavLinks({ places, place }: { places: Destination[]; place: "bar" | "tabs" }) {
  const pathname = usePathname();
  const tabs = place === "tabs";
  return (
    <nav aria-label="Main" className={tabs ? "dna-frame-bar fixed inset-x-0 bottom-0 z-30 border-t border-dna-line-on-ceramic pb-[env(safe-area-inset-bottom)] md:hidden" : "hidden md:block"}>
      <ul className={tabs ? "mx-auto flex max-w-xl gap-1 px-2 py-1.5" : "flex items-center gap-1.5"}>
        {places.map(({ href, label, short, icon }) => {
          const current = pathname === href;
          return (
            <li key={href} className={tabs ? "flex flex-1" : undefined}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative flex rounded-dna-control transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px",
                  tabs ? "flex-1 flex-col items-center gap-1 py-2 text-[0.75rem] font-medium" : "items-center gap-2 px-3 py-2 text-dna-sm",
                  current ? "text-dna-on-ceramic" : "text-dna-titanium-on-ceramic hover:text-dna-on-ceramic",
                  current && !tabs && "bg-dna-ceramic-pressed font-medium shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18),inset_-1px_-1px_0_rgb(255_255_255/0.6)]",
                )}
              >
                <Icon name={icon} className={tabs ? "size-5" : "size-4"} />
                {tabs ? (short ?? label) : label}
                {current ? (
                  <svg aria-hidden="true" viewBox="0 0 40 6" className="absolute -bottom-0.5 left-1/2 h-1.5 w-8 -translate-x-1/2" fill="none">
                    <path d="M2 1.5 Q20 7 38 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
