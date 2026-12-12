"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { CompanionModule } from "@/components/console/companion";
import { formatElapsed, useConsoleStatus } from "@/components/console/console-status";
import { LabIcon } from "@/components/console/lab-icon";
import { Meridian } from "@/components/console/meridian";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { isActivePath, workspaceNav, type NavItem } from "@/lib/navigation";

/**
 * The frame approved in /design-preview/home (docs/social/feed.md §A): the
 * destinations in a row on the frosted ceramic top bar, the Companion as a
 * compact instrument at its right that opens the full module, and, below
 * 900px, a bottom tab bar with the four most used destinations and More.
 * Same seven destinations, labels and order as the old rail.
 */

const SHORT: Record<string, string> = { "/evolution-lab": "Lab" };
/** On phones: the four most used, then More. */
const TAB_BAR = ["/", "/evolution-lab", "/agents", "/projects"];

function DestIcon({ item, className }: { item: NavItem; className?: string }) {
  return item.icon === "lab" ? <LabIcon className={className} /> : <Icon name={item.icon} className={className} />;
}

/** The active-page marker: a short arc of the Meridian ring under the label (a shape, not a colour). */
function MeridianArc() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 6" className="absolute -bottom-0.5 left-1/2 h-1.5 w-8 -translate-x-1/2" fill="none">
      <path d="M2 1.5 Q20 7 38 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** The pathname is read inside Suspense (prerendering may not know it); the fallback shows no active page. */
export function TopNav() {
  return (
    <Suspense fallback={<TopNavRow pathname={null} />}>
      <LiveTopNav />
    </Suspense>
  );
}

function LiveTopNav() {
  return <TopNavRow pathname={usePathname()} />;
}

function TopNavRow({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Workspace" className="hidden min-w-0 min-[900px]:block">
      <ul className="flex items-center gap-0.5 min-[1100px]:gap-1.5">
        {workspaceNav.map((item) => {
          const current = pathname !== null && isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-2 rounded-dna-control px-2 py-2 text-dna-sm whitespace-nowrap transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px min-[1100px]:px-3",
                  current
                    ? "bg-dna-ceramic-pressed font-medium text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18),inset_-1px_-1px_0_rgb(255_255_255/0.6)]"
                    : "text-dna-titanium-on-ceramic hover:bg-dna-ceramic-raised hover:text-dna-on-ceramic",
                )}
              >
                <DestIcon item={item} className="hidden size-4 shrink-0 min-[1240px]:block" />
                {item.label}
                {current ? <MeridianArc /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The Companion, folded into the top bar: status word + one gauge; a click or Enter opens the full module. Real data only. */
export function CompanionInstrument() {
  const reading = useConsoleStatus();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  if (reading.state !== "ready") {
    const failed = reading.state === "error";
    return (
      <div className="dna-polymer flex h-10 items-center gap-2.5 rounded-dna-control px-3" data-companion={reading.state}>
        <Meridian size={16} ticks={false} ringTone="titanium" />
        {failed ? <span className="text-dna-xs text-dna-titanium">Status unavailable</span> : <span role="status" className="sr-only">Loading status…</span>}
      </div>
    );
  }

  const { status, now } = reading;
  const running = status.running ? { agent: status.running.agent, elapsed: formatElapsed(status.running.startedAt, now) } : null;
  const budget = status.budget;
  const used = budget ? budget.used / budget.limit : 0;
  const word = running ? "WORKING" : status.model ? "READY" : "SET UP";
  const spoken = running
    ? `Companion: ${running.agent} is working, ${running.elapsed}.`
    : status.model
      ? "Companion: ready."
      : "Companion: no AI provider set up.";
  const budgetText = budget ? ` ${budget.used.toLocaleString("en-US")} of ${budget.limit.toLocaleString("en-US")} tokens used today.` : "";

  return (
    <div ref={wrapper} className="relative" data-companion="ready">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${spoken}${budgetText} Show details`}
        onClick={() => setOpen((v) => !v)}
        className="dna-polymer flex h-10 items-center gap-2.5 rounded-dna-control px-3 transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px"
      >
        <Meridian size={16} ticks={false} />
        <span aria-hidden className="dna-dot text-[0.875rem] text-dna-ivory">
          {word}
        </span>
        {budget ? (
          <span aria-hidden className="relative hidden h-1 w-10 overflow-hidden rounded-full bg-dna-line-strong/50 sm:block">
            <span className="absolute inset-y-0 left-0 rounded-full bg-dna-ivory" style={{ width: `${Math.min(100, Math.max(4, used * 100))}%` }} />
          </span>
        ) : null}
        <Icon name="arrowRight" className={cn("size-3.5 text-dna-titanium transition-transform duration-[160ms] ease-dna", open ? "-rotate-90" : "rotate-90")} />
      </button>
      <div id={panelId} hidden={!open} className="absolute top-full right-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))]">
        <CompanionModule state={{ running, context: status.context, budget: status.budget, model: status.model }} defaultOpen />
      </div>
    </div>
  );
}

export function TabBar() {
  return (
    <Suspense fallback={<TabBarRow pathname={null} />}>
      <LiveTabBar />
    </Suspense>
  );
}

function LiveTabBar() {
  return <TabBarRow pathname={usePathname()} />;
}

function TabBarRow({ pathname }: { pathname: string | null }) {
  const active = (href: string) => pathname !== null && isActivePath(pathname, href);
  const sheet = useRef<HTMLDialogElement>(null);
  const tabs = workspaceNav.filter((d) => TAB_BAR.includes(d.href));
  const more = workspaceNav.filter((d) => !TAB_BAR.includes(d.href));
  const moreActive = more.some((d) => active(d.href));
  const item =
    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-dna-control py-2 text-[0.75rem] font-medium transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px";
  return (
    <>
      <nav aria-label="Workspace" className="dna-frame-bar fixed inset-x-0 bottom-0 z-30 border-t border-dna-line-on-ceramic pb-[env(safe-area-inset-bottom)] min-[900px]:hidden">
        <ul className="mx-auto flex max-w-xl items-stretch gap-1 px-2 pt-1.5 pb-1.5">
          {tabs.map((d) => {
            const current = active(d.href);
            return (
              <li key={d.href} className="flex flex-1">
                <Link href={d.href} aria-current={current ? "page" : undefined} className={cn(item, current ? "text-dna-on-ceramic" : "text-dna-titanium-on-ceramic")}>
                  <DestIcon item={d} className="size-5" />
                  {SHORT[d.href] ?? d.label}
                  {current ? <MeridianArc /> : null}
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => sheet.current?.showModal()}
              className={cn(item, moreActive ? "text-dna-on-ceramic" : "text-dna-titanium-on-ceramic")}
            >
              <Icon name="menu" className="size-5" />
              More
              {moreActive ? <MeridianArc /> : null}
            </button>
          </li>
        </ul>
      </nav>
      <dialog
        ref={sheet}
        aria-label="More destinations"
        className="dna-ceramic mt-auto mb-0 w-full max-w-none rounded-t-dna-card p-0 text-dna-on-ceramic backdrop:bg-black/45 min-[900px]:hidden"
        onClick={(event) => {
          if (event.target === sheet.current) sheet.current?.close();
        }}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <p className="text-dna-sm font-semibold">More</p>
          <button type="button" onClick={() => sheet.current?.close()} className="dna-btn dna-btn-ceramic px-3 py-1.5 text-dna-sm">
            Close
          </button>
        </div>
        <ul className="flex flex-col gap-1 px-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {more.map((d) => {
            const current = active(d.href);
            return (
              <li key={d.href}>
                <Link
                  href={d.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => sheet.current?.close()}
                  className={cn("flex items-center gap-3 rounded-dna-control px-3 py-3 text-dna-md text-dna-on-ceramic hover:bg-dna-ceramic-raised", current && "bg-dna-ceramic-pressed font-medium")}
                >
                  <DestIcon item={d} className="size-5" />
                  {d.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
