"use client";

import { invite } from "@city/app/room-actions";
import { useForm } from "./action-form";
import { Field, Result, secondary } from "./parts";

export function InviteForm() {
  const { state, busy, form } = useForm(invite, null);
  return (
    <form {...form} className="flex max-w-md flex-col gap-4">
      <Field id="label" name="label" label="Who is it for?" maxLength={60} autoComplete="off" hint="Only you see this." required />
      <button type="submit" disabled={busy} className={`${secondary} w-fit`}>{busy ? "Making it…" : "Make an invitation"}</button>
      {state && !busy ? <Result ok={state.ok}>{state.message}</Result> : null}
      {state?.link ? <Field id="link" label="Invitation link" readOnly value={state.link} onFocus={(e) => e.target.select()} className="font-dna-mono text-dna-xs" /> : null}
    </form>
  );
}
