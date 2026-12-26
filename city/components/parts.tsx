import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** The City's few building blocks, on the shared design tokens. */

export const control =
  "w-full min-w-0 rounded-dna-control bg-dna-base px-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset placeholder:text-dna-titanium aria-[invalid=true]:ring-dna-oxide";
export const primary = "dna-btn dna-btn-primary";
export const secondary = "dna-btn dna-btn-secondary";
export const quiet = "dna-btn dna-btn-quiet px-2.5";

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="font-dna-serif text-dna-2xl font-medium text-balance break-words text-dna-ivory">{children}</h1>;
}
export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-2 max-w-xl text-dna-sm text-dna-titanium">{children}</p>;
}
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-dna-md font-semibold text-dna-ivory">{children}</h2>;
}

export function Field({ label, hint, className, ...input }: { label: string; hint?: string } & ComponentProps<"input"> & { id: string }) {
  return (
    <div>
      <label htmlFor={input.id} className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">{label}</label>
      <input {...input} aria-describedby={hint ? `${input.id}-hint` : undefined} className={cn(control, "h-11", className)} />
      {hint ? <p id={`${input.id}-hint`} className="mt-1.5 text-dna-xs text-dna-titanium">{hint}</p> : null}
    </div>
  );
}

export function TextArea({ label, className, ...area }: { label: string } & ComponentProps<"textarea"> & { id: string }) {
  return (
    <div>
      <label htmlFor={area.id} className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">{label}</label>
      <textarea {...area} className={cn(control, "min-h-24 resize-y py-2.5", className)} />
    </div>
  );
}

/** A result in words with a shape beside it, never colour alone. */
export function Result({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p role="status" className={cn("flex items-start gap-2 text-dna-sm", ok ? "text-dna-ivory" : "text-dna-amber")}>
      <span aria-hidden="true" className="font-semibold">{ok ? "✓" : "!"}</span>
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** Words people wrote: text only, their line breaks kept, nothing clickable. */
export function Words({ children }: { children: string }) {
  return <p className="text-dna-sm break-words whitespace-pre-wrap text-dna-ivory">{children}</p>;
}

/** Dates read the same on the server and in every browser. */
export function When({ date }: { date: Date }) {
  return (
    <time dateTime={date.toISOString()} className="text-dna-xs text-dna-titanium">
      {date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })}
    </time>
  );
}
