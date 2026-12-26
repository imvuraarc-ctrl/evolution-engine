"use client";

import { useState } from "react";
import { report } from "@city/app/room-actions";
import { cn } from "@/lib/cn";
import { useForm } from "./action-form";
import { control, quiet, Result, secondary, TextArea } from "./parts";

/** Reporting a Room, post or note: what is wrong, and anything worth adding. */
export function ReportForm({ kind, id, about, categories }: { kind: "room" | "post" | "note"; id: string; about: string; categories: Record<string, string> }) {
  const { state, busy, form } = useForm(report, null);
  const [open, setOpen] = useState(false);
  if (state?.ok) return <Result ok>{state.message}</Result>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} aria-label={`Report: ${about}`} className={quiet}>Report</button>;
  return (
    <form {...form} className="my-2 flex w-full flex-col gap-4 rounded-dna-control bg-dna-overlay p-4">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor={`category-${id}`} className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">What is wrong?</label>
        <select id={`category-${id}`} name="category" defaultValue="" autoFocus className={cn(control, "h-11")}>
          <option value="" disabled>Choose one</option>
          {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <TextArea id={`details-${id}`} name="details" label="Anything to add? (optional)" maxLength={500} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={secondary}>{busy ? "Sending…" : "Send report"}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>Cancel</button>
      </div>
      {state && !busy ? <Result ok={false}>{state.message}</Result> : null}
      <p className="text-dna-xs text-dna-titanium">If someone is in danger now, call 911.</p>
    </form>
  );
}
