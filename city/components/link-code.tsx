"use client";

import { getLinkCode, type LinkState } from "@city/app/room-actions";
import { showLinkCode } from "@/lib/domain/city-link";
import { useForm } from "./action-form";
import { Result, secondary } from "./parts";

/** One code at a time, for typing into the engine on your own computer. */
export function LinkCode() {
  const { state, busy, form } = useForm<LinkState>(() => getLinkCode(), null);
  return (
    <form {...form} className="flex flex-col items-start gap-3">
      <button type="submit" disabled={busy} className={secondary}>{busy ? "Making it…" : state?.code ? "Get a new code" : "Get a code"}</button>
      {state?.code && !busy ? <output className="rounded-dna-control bg-dna-base px-5 py-3 font-dna-mono text-dna-xl tracking-[0.12em] text-dna-ivory ring-1 ring-dna-line-strong ring-inset">{showLinkCode(state.code)}</output> : null}
      {state && !busy ? <Result ok={state.ok}>{state.message}</Result> : null}
    </form>
  );
}
