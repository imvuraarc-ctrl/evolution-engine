"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CompanionModule, type CompanionState } from "@/components/console/companion";
import { LabIcon } from "@/components/console/lab-icon";
import { Meridian } from "@/components/console/meridian";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

/**
 * The proposed frame (docs/social/feed.md §A): one translucent ceramic top bar
 * with the destinations in a row, the Companion as a compact instrument on the
 * right that expands on click, and, below 900px, a bottom tab bar with More.
 * Preview only: links stay on this page; the real app is unchanged.
 */

type Dest = { id: string; label: string; short: string; icon: IconName | "lab"; href: string };

const DESTINATIONS: Dest[] = [
  { id: "home", label: "Home", short: "Home", icon: "overview", href: "#feed" },
  { id: "lab", label: "Evolution Lab", short: "Lab", icon: "lab", href: "#other-pages" },
  { id: "agents", label: "Agents", short: "Agents", icon: "agents", href: "#other-pages" },
  { id: "projects", label: "Projects", short: "Projects", icon: "projects", href: "#other-pages" },
  { id: "objectives", label: "Objectives", short: "Objectives", icon: "target", href: "#other-pages" },
  { id: "activity", label: "Activity", short: "Activity", icon: "activity", href: "#other-pages" },
  { id: "settings", label: "Settings", short: "Settings", icon: "settings", href: "#knows" },
];

/** On phones: the four most used, then More. */
const TAB_BAR = ["home", "lab", "agents", "projects"];

const COMPANION: CompanionState = {
  running: null,
  context: { input: 2_410, window: 8_192 },
  budget: { used: 21_300, limit: 300_000 },
  model: { name: "qwen2.5:3b" },
};

function DestIcon({ icon, className }: { icon: Dest["icon"]; className?: string }) {
  return icon === "lab" ? <LabIcon className={className} /> : <Icon name={icon} className={className} />;
}

function TopNav({ active }: { active: string }) {
  return (
    <nav aria-label="Workspace" className="hidden min-w-0 min-[900px]:block">
      <ul className="flex items-center gap-0.5 min-[1100px]:gap-1.5">
        {DESTINATIONS.map((d) => {
          const current = d.id === active;
          return (
            <li key={d.id}>
              <a
                href={d.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-2 rounded-dna-control px-2 py-2 text-dna-sm whitespace-nowrap transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px min-[1100px]:px-3",
                  current
                    ? "bg-dna-ceramic-pressed font-medium text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18),inset_-1px_-1px_0_rgb(255_255_255/0.6)]"
                    : "text-dna-titanium-on-ceramic hover:bg-dna-ceramic-raised hover:text-dna-on-ceramic",
                )}
              >
                <DestIcon icon={d.icon} className="hidden size-4 shrink-0 min-[1240px]:block" />
                {d.label}
                {current ? <MeridianArc /> : null}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The active-page marker: a short arc of the Meridian ring under the label (a shape, not a colour). */
function MeridianArc() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 6" className="absolute -bottom-0.5 left-1/2 h-1.5 w-8 -translate-x-1/2" fill="none">
      <path d="M2 1.5 Q20 7 38 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** The Companion, folded into the top bar: status word + one gauge; Enter or a click opens the full module. */
function CompanionInstrument() {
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

  const used = COMPANION.budget!.used / COMPANION.budget!.limit;
  return (
    <div ref={wrapper} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Companion: ready. 21,300 of 300,000 tokens used today. Show details"
        onClick={() => setOpen((v) => !v)}
        className="dna-polymer flex h-10 items-center gap-2.5 rounded-dna-control px-3 transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px"
      >
        <Meridian size={16} ticks={false} />
        <span aria-hidden className="dna-dot text-[0.875rem] text-dna-ivory">READY</span>
        <span aria-hidden className="relative hidden h-1 w-10 overflow-hidden rounded-full bg-dna-line-strong/50 sm:block">
          <span className="absolute inset-y-0 left-0 rounded-full bg-dna-ivory" style={{ width: `${Math.max(4, used * 100)}%` }} />
        </span>
        <Icon name="arrowRight" className={cn("size-3.5 text-dna-titanium transition-transform duration-[160ms] ease-dna", open ? "-rotate-90" : "rotate-90")} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute top-full right-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))]"
      >
        <CompanionModule state={COMPANION} sample defaultOpen />
      </div>
    </div>
  );
}

function Profile() {
  return (
    <span
      role="img"
      aria-label="Not signed in (preview)"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-dna-ceramic-pressed text-dna-sm font-semibold text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18)]"
    >
      <span aria-hidden="true">G</span>
    </span>
  );
}

function TabBar({ active }: { active: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const tabs = DESTINATIONS.filter((d) => TAB_BAR.includes(d.id));
  const more = DESTINATIONS.filter((d) => !TAB_BAR.includes(d.id));
  const item =
    "relative flex flex-1 flex-col items-center justify-center gap-1 rounded-dna-control py-2 text-[0.75rem] font-medium transition-transform duration-[120ms] ease-dna active:translate-x-px active:translate-y-px";
  return (
    <>
      <nav
        aria-label="Workspace"
        className="dna-frame-bar fixed inset-x-0 bottom-0 z-30 border-t border-dna-line-on-ceramic pb-[env(safe-area-inset-bottom)] min-[900px]:hidden"
      >
        <ul className="mx-auto flex max-w-xl items-stretch gap-1 px-2 pt-1.5 pb-1.5">
          {tabs.map((d) => {
            const current = d.id === active;
            return (
              <li key={d.id} className="flex flex-1">
                <a
                  href={d.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(item, current ? "text-dna-on-ceramic" : "text-dna-titanium-on-ceramic")}
                >
                  <DestIcon icon={d.icon} className="size-5" />
                  {d.short}
                  {current ? <MeridianArc /> : null}
                </a>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button type="button" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()} className={cn(item, "text-dna-titanium-on-ceramic")}>
              <Icon name="menu" className="size-5" />
              More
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
          {more.map((d) => (
            <li key={d.id}>
              <a
                href={d.href}
                onClick={() => sheet.current?.close()}
                className="flex items-center gap-3 rounded-dna-control px-3 py-3 text-dna-md text-dna-on-ceramic hover:bg-dna-ceramic-raised"
              >
                <DestIcon icon={d.icon} className="size-5" />
                {d.label}
              </a>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}

export function PreviewFrame({ children }: { children: ReactNode }) {
  const active = "home";
  return (
    <div className="dna-ceramic-body min-h-dvh bg-dna-ceramic pb-24 min-[900px]:pb-0">
      <a href="#feed" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-dna-control focus:bg-dna-ivory focus:px-3 focus:py-2 focus:text-dna-base">
        Skip to main content
      </a>
      <header className="dna-frame-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-3 px-4 md:px-6">
          <a href="#feed" className="flex shrink-0 items-center gap-2.5 rounded-dna-control px-1 py-1" aria-label="Evolution Engine — Home">
            <Meridian size={28} ringTone="graphite" node="graphite" tickTone="steel" />
            <span aria-hidden="true" className="hidden flex-col leading-tight min-[1240px]:flex">
              <span className="text-dna-sm font-semibold tracking-tight text-dna-on-ceramic">Evolution</span>
              <span className="text-[0.6rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
            </span>
          </a>
          <TopNav active={active} />
          <div className="flex shrink-0 items-center gap-2.5">
            <CompanionInstrument />
            <Profile />
          </div>
        </div>
      </header>
      {children}
      <TabBar active={active} />
    </div>
  );
}
