"use client";

import { useId, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { TRANSLUCENCY_LEVELS, type TranslucencyLevel } from "@/lib/design/tokens";
import { DEFAULT_TRANSLUCENCY, isTranslucencyLevel, TRANSLUCENCY_KEY } from "./translucency";

/**
 * Chooses how translucent the console is: Subtle, Medium or Strong. The
 * choice applies at once to the whole app (data-translucency on <html>) and
 * is remembered by this browser only.
 */

const LABEL: Record<TranslucencyLevel, string> = { subtle: "Subtle", medium: "Medium", strong: "Strong" };
const listeners = new Set<() => void>();

function current(): TranslucencyLevel {
  const value = document.documentElement.getAttribute("data-translucency");
  return isTranslucencyLevel(value) ? value : DEFAULT_TRANSLUCENCY;
}

function choose(level: TranslucencyLevel) {
  document.documentElement.setAttribute("data-translucency", level);
  try {
    window.localStorage.setItem(TRANSLUCENCY_KEY, level);
  } catch {
    // Storage blocked: the level still applies until the page is reloaded.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function TranslucencySwitch({ tone = "dna", legend }: { tone?: "dna" | "legacy"; legend: string }) {
  const level = useSyncExternalStore(subscribe, current, () => DEFAULT_TRANSLUCENCY);
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={cn("mb-2 text-sm font-semibold", tone === "dna" ? "text-dna-ivory" : "text-ink")}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {TRANSLUCENCY_LEVELS.map((option) => (
          <label
            key={option}
            className={cn(
              "flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm ring-1 ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
              tone === "dna"
                ? cn("ring-dna-line-strong has-[:focus-visible]:outline-dna-ivory", option === level ? "bg-dna-overlay text-dna-ivory" : "text-dna-titanium")
                : cn("ring-line-strong has-[:focus-visible]:outline-accent", option === level ? "bg-accent-soft font-semibold text-accent-strong" : "text-ink-muted"),
            )}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === level}
              onChange={() => choose(option)}
              className="sr-only"
            />
            <span aria-hidden="true" className={cn("size-2.5 rounded-full ring-1 ring-current", option === level ? "bg-current" : "")} />
            {LABEL[option]}
            {option === DEFAULT_TRANSLUCENCY ? <span className="text-xs">(default)</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
