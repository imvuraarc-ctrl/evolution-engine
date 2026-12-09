"use client";

import { Suspense, useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { Brand } from "./brand";
import { NavLinks, NavLinksFallback } from "./nav-links";
import { PhaseCard } from "./phase-card";

/**
 * Mobile navigation drawer built on the native <dialog> element, which
 * provides focus trapping, Escape-to-close and an inert background for free.
 */
export function MobileNav() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-controls="mobile-nav"
        className="flex size-10 items-center justify-center rounded-xl text-ink-muted ring-1 ring-inset ring-line transition-colors hover:bg-accent-soft hover:text-accent-strong md:hidden"
      >
        <Icon name="menu" />
        <span className="sr-only">Open navigation</span>
      </button>

      <dialog
        ref={dialogRef}
        id="mobile-nav"
        aria-label="Workspace navigation"
        // Clicking the backdrop (the dialog element itself) closes the drawer.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[85vw] flex-col bg-surface p-0 shadow-raised backdrop:bg-night/40 backdrop:backdrop-blur-[2px] open:flex md:hidden"
      >
        <div className="flex h-full flex-col p-6">
          <div className="mb-8 flex items-center justify-between">
            <Brand />
            <button
              type="button"
              onClick={close}
              className="flex size-10 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-accent-soft hover:text-accent-strong"
            >
              <Icon name="close" />
              <span className="sr-only">Close navigation</span>
            </button>
          </div>
          <nav aria-label="Workspace" className="flex-1">
            <Suspense fallback={<NavLinksFallback />}>
              <NavLinks onNavigate={close} />
            </Suspense>
          </nav>
          <PhaseCard />
        </div>
      </dialog>
    </>
  );
}
