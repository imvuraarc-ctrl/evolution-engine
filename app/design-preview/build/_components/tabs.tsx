"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { BuildingTab } from "./building-tab";
import { MakeTab } from "./make-tab";
import { RoomTab } from "./room-tab";

const TABS = [
  { id: "building", label: "Your building", panel: <BuildingTab /> },
  { id: "inside", label: "Inside your Room", panel: <RoomTab /> },
  { id: "make", label: "Make something", panel: <MakeTab /> },
];

/** All three stay mounted, so nothing built is lost by looking at another tab. */
export function BuildTabs() {
  const [open, setOpen] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowRight: (open + 1) % TABS.length, ArrowLeft: (open + TABS.length - 1) % TABS.length, Home: 0, End: TABS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setOpen(to);
    tabs.current[to]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label="What to build" onKeyDown={onKeyDown} className="flex flex-wrap gap-1 border-b border-dna-line-strong/60">
        {TABS.map((tab, i) => (
          <button key={tab.id} ref={(el) => void (tabs.current[i] = el)} type="button" role="tab" id={`tab-${tab.id}`} aria-selected={i === open} aria-controls={`panel-${tab.id}`} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)} className={cn("-mb-px min-h-11 cursor-pointer border-b-2 px-3 text-dna-sm", i === open ? "border-b-dna-ivory font-semibold text-dna-ivory" : "border-b-transparent text-dna-titanium hover:text-dna-ivory")}>
            {tab.label}
          </button>
        ))}
      </div>
      {TABS.map((tab, i) => <div key={tab.id} role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} hidden={i !== open} className="pt-6">{tab.panel}</div>)}
    </div>
  );
}
