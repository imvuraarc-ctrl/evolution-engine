"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shared controls of the build preview. */

export const secondary = "dna-btn dna-btn-secondary";
export const quiet = "dna-btn dna-btn-quiet px-2.5";
export const card = "dna-surface-raised min-w-0 rounded-dna-card p-5";
export const field = "w-full min-w-0 rounded-dna-control bg-dna-base px-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset";

/** One choice from a few. The chosen one is outlined and bold, not only coloured. */
export function Choice<T extends string>({ legend, options, value, onChange, swatch }: { legend: string; options: Record<T, string>; value: T; onChange: (value: T) => void; swatch?: (value: T) => string }) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-dna-sm font-medium text-dna-ivory">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(options) as T[]).map((option) => (
          <label key={option} className={cn("flex min-h-10 cursor-pointer items-center gap-2 rounded-dna-control bg-dna-base px-3 text-dna-sm ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2", option === value ? "font-semibold text-dna-ivory ring-2 ring-dna-ivory" : "text-dna-titanium ring-1 ring-dna-line-strong hover:text-dna-ivory")}>
            <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} className="sr-only" />
            {swatch ? <span aria-hidden="true" className="size-3.5 rounded-full ring-1 ring-dna-line-strong" style={{ background: swatch(option) }} /> : null}
            {options[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function UndoRow({ onUndo, onRedo, onReset, canUndo, canRedo, children }: { onUndo: () => void; onRedo: () => void; onReset: () => void; canUndo: boolean; canRedo: boolean; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={onUndo} disabled={!canUndo} className={secondary}>Undo</button>
      <button type="button" onClick={onRedo} disabled={!canRedo} className={secondary}>Redo</button>
      <button type="button" onClick={onReset} className={quiet}>Start over</button>
      {children}
    </div>
  );
}
