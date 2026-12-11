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
        aria-label="Menu: open navigation"
        className="dna-btn dna-btn-ceramic min-h-9 px-3 text-dna-xs md:hidden"
      >
        <Icon name="menu" className="size-4" />
        Menu
      </button>

      <dialog
        ref={dialogRef}
        id="mobile-nav"
        aria-label="Workspace navigation"
        // Clicking the backdrop (the dialog element itself) closes the drawer.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="dna-frame-bar fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[85vw] flex-col p-0 shadow-[4px_0_24px_rgb(0_0_0/0.25)] backdrop:bg-black/45 open:flex md:hidden"
      >
        <div className="flex h-full flex-col gap-8 px-4 py-6">
          <div className="flex items-center justify-between">
            <Brand />
            <button type="button" onClick={close} className="dna-btn dna-btn-ceramic size-10 min-h-10 p-0">
              <Icon name="close" className="size-5" />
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
