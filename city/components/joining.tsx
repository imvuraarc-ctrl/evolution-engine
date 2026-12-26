"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { checkHandle, chooseName, confirmCode, enterInvitation, submitQuestions, type QuestionsState } from "@city/app/account-actions";
import { cn } from "@/lib/cn";
import { handleProblem, OUTSIDE_US, STATES } from "@/lib/domain/joining";
import { useForm } from "./action-form";
import { control, Field, Lead, PageTitle, primary, Result } from "./parts";

/**
 * What follows the "#" in our links (an invitation, or a sign-in code). Browsers never send it to a server;
 * it is read once, then taken out of the address bar and the history.
 */
function useLinkSecret(use: (secret: string) => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const secret = window.location.hash.slice(1);
    if (secret) window.history.replaceState(null, "", window.location.pathname);
    use(secret);
  });
}

export function OpenInvitation() {
  const [message, setMessage] = useState<string | null>(null);
  const [, start] = useTransition();
  useLinkSecret((token) => {
    if (!token) return setMessage("You need an invitation to join. If you have one, open the link in it again.");
    start(async () => {
      const result = await enterInvitation(token);
      if (result) setMessage(result.message);
    });
  });
  return (
    <>
      <PageTitle>Your invitation</PageTitle>
      <div className="mt-5 min-h-10">{message ? <Result ok={false}>{message}</Result> : <p role="status" className="text-dna-sm text-dna-titanium">Opening…</p>}</div>
    </>
  );
}

/** The link in the email. It never signs anybody in by being opened: some email scanners open every link. */
export function ConfirmLink() {
  const [link, setLink] = useState<{ email: string; code: string } | "missing" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, start] = useTransition();
  useLinkSecret((secret) => {
    const parts = new URLSearchParams(secret);
    const email = parts.get("email");
    const code = parts.get("code");
    setLink(email && code ? { email, code } : "missing");
  });
  if (link === null) return <PageTitle>Sign in</PageTitle>;
  if (link === "missing")
    return (
      <>
        <PageTitle>This link is incomplete</PageTitle>
        <Lead>Open it again from the email, or type the code from the email where you started.</Lead>
      </>
    );
  return (
    <>
      <PageTitle>Is this you?</PageTitle>
      <Lead>
        Sign in as <span className="break-all text-dna-ivory">{link.email}</span>. If you didn’t ask for this, close this page.
      </Lead>
      <div className="mt-6 flex flex-col items-start gap-4">
        <button
          type="button"
          disabled={busy}
          className={primary}
          onClick={() =>
            start(async () => {
              const result = await confirmCode(link);
              if (result) setMessage(result.message);
            })
          }
        >
          {busy ? "Checking…" : "Confirm"}
        </button>
        {message && !busy ? <Result ok={false}>{message}</Result> : null}
      </div>
    </>
  );
}

export function TwoQuestions() {
  const { state, busy, form } = useForm<QuestionsState>(submitQuestions, null);
  return (
    <>
      <PageTitle>Two questions first</PageTitle>
      <Lead>We check your answers, then drop them. We keep only that you passed, and when.</Lead>
      <form {...form} noValidate className="mt-6 flex flex-col gap-6">
        <fieldset>
          <legend className="mb-1.5 text-dna-sm font-medium text-dna-ivory">When were you born?</legend>
          <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-3">
            {(["month", "day", "year"] as const).map((name) => (
              <div key={name}>
                <label htmlFor={`born-${name}`} className="mb-1 block text-dna-xs text-dna-titanium">{{ month: "Month", day: "Day", year: "Year" }[name]}</label>
                <input id={`born-${name}`} name={name} inputMode="numeric" autoComplete={`bday-${name}`} maxLength={name === "year" ? 4 : 2} placeholder={{ month: "MM", day: "DD", year: "YYYY" }[name]} className={cn(control, "h-11 font-dna-mono tabular-nums")} />
              </div>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="state" className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">Where do you live?</label>
          <select id="state" name="state" defaultValue="" className={cn(control, "h-11")}>
            <option value="" disabled>Choose a state</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
            <option>{OUTSIDE_US}</option>
          </select>
        </div>
        <button type="submit" disabled={busy} className={`${primary} w-fit`}>{busy ? "Checking…" : "Continue"}</button>
        {state && !busy ? <Result ok={false}>{state.result === "expired" ? "Your hour to finish joining is over. Open your invitation again." : "Enter a full date of birth and choose where you live."}</Result> : null}
      </form>
    </>
  );
}

export function ChooseName() {
  const { state, busy, form } = useForm(chooseName, null);
  const [handle, setHandle] = useState("");
  const [name, setName] = useState("");
  const [checked, setChecked] = useState<{ handle: string; ok: boolean; message: string } | null>(null);
  const problem = handle ? handleProblem(handle) : null;
  useEffect(() => {
    if (!handle || problem) return;
    let current = true;
    const wait = setTimeout(async () => {
      const result = await checkHandle(handle).catch(() => null);
      if (current && result) setChecked({ handle, ...result });
    }, 350);
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [handle, problem]);
  const answer = problem ? { ok: false, message: problem } : checked?.handle === handle ? checked : null;
  return (
    <>
      <PageTitle>What should we call you?</PageTitle>
      <Lead>No real name needed.</Lead>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <form {...form} noValidate className="flex flex-col gap-5">
          <div>
            <Field id="handle" name="handle" label="Handle" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase().trim())} maxLength={20} autoCapitalize="none" autoComplete="off" spellCheck={false} aria-invalid={problem ? true : undefined} />
            <div className="mt-2 min-h-6">{answer ? <Result ok={answer.ok}>{answer.message}</Result> : null}</div>
          </div>
          <Field id="name" name="name" label="Room name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" hint="You can change this later. The handle stays." />
          <button type="submit" disabled={busy || !handle || !!problem || !name.trim()} className={`${primary} w-fit`}>{busy ? "Opening…" : "Open my Room"}</button>
          {state && !state.ok && !busy ? <Result ok={false}>{state.message}</Result> : null}
        </form>
        <div>
          <h2 className="text-dna-sm font-medium text-dna-titanium">What others will see</h2>
          <div className="dna-surface-raised mt-3 rounded-dna-card p-5">
            <p className="font-dna-serif text-dna-lg font-medium break-words text-dna-ivory">{name.trim() || "Room name"}</p>
            <p className="mt-1 text-dna-sm break-all text-dna-titanium">@{handle || "handle"}</p>
            <p className="mt-4 text-dna-sm text-dna-titanium">No story yet.</p>
          </div>
        </div>
      </div>
    </>
  );
}
