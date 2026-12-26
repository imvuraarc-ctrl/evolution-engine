"use client";

import { startTransition, useActionState, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { primary, quiet, Result, secondary } from "./parts";

type State = { ok: boolean; message: string } | null;
export type FormAction = (state: State, form: FormData) => Promise<State>;

/** Runs a form's action without React's automatic reset, so a refused form keeps the person's words. */
export function useForm<S>(action: (state: Awaited<S>, form: FormData) => S | Promise<S>, initial: Awaited<S>) {
  const [state, run, busy] = useActionState(action, initial);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => run(data));
  };
  return { state, busy, form: { action: run, onSubmit } };
}

const words = (form: HTMLFormElement) => JSON.stringify([...new FormData(form)]);

/** A form with one button, which says what happened. Once it works, the boxes empty (unless `keep`). */
export function ActionForm({ action, submit, pending, look = "primary", keep, children, className }: { action: FormAction; submit: string; pending: string; look?: "primary" | "secondary"; keep?: boolean; children?: ReactNode; className?: string }) {
  const { state, busy, form } = useForm(action, null);
  const element = useRef<HTMLFormElement>(null);
  const sent = useRef("");
  // Empty the boxes only if they still hold what was sent: somebody may already be writing the next thing.
  useEffect(() => {
    if (state?.ok && !keep && element.current && words(element.current) === sent.current) element.current.reset();
  }, [state, keep]);
  return (
    <form
      ref={element}
      action={form.action}
      onSubmit={(event) => {
        sent.current = words(event.currentTarget);
        form.onSubmit(event);
      }}
      className={cn("flex flex-col gap-4", className)}
    >
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className={look === "primary" ? primary : secondary}>{busy ? pending : submit}</button>
        {state && !busy ? <Result ok={state.ok}>{state.message}</Result> : null}
      </div>
    </form>
  );
}

/** A small button for one item. With `sure`, it asks once more before doing anything that can't be undone. */
export function ItemButton({ action, values, label, about, sure }: { action: FormAction; values: Record<string, string>; label: string; about: string; sure?: string }) {
  const { state, busy, form } = useForm(action, null);
  const [asking, setAsking] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const question = useId();
  useEffect(() => {
    if (asking) cancel.current?.focus();
  }, [asking]);
  return (
    <form {...form} className="flex flex-wrap items-center gap-x-2">
      {Object.entries(values).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {sure && !asking ? (
        <button type="button" onClick={() => setAsking(true)} aria-label={`${label}: ${about}`} className={quiet}>{label}</button>
      ) : (
        <>
          {sure ? <span id={question} className="px-2.5 text-dna-sm text-dna-ivory">{sure}</span> : null}
          <button type="submit" disabled={busy} aria-describedby={sure ? question : undefined} aria-label={`${label}: ${about}`} className={sure ? secondary : quiet}>{label}</button>
          {sure ? <button ref={cancel} type="button" onClick={() => setAsking(false)} className={quiet}>Cancel</button> : null}
        </>
      )}
      {state && !state.ok && !busy ? <Result ok={false}>{state.message}</Result> : null}
    </form>
  );
}
