"use client";

import { useState, useTransition, type FormEvent } from "react";
import { confirmCode, requestCode, type CodeState } from "@city/app/account-actions";
import { useForm } from "./action-form";
import { Field, Lead, PageTitle, primary, quiet, Result } from "./parts";
import { PasskeySignIn } from "./passkeys";

/** Email, then the code from that email. The same two steps for joining and for coming back. */
export function EmailAndCode({ joining }: { joining: boolean }) {
  const { state, busy, form } = useForm<CodeState>(requestCode, { step: "email", email: "", message: null, ok: true });
  const [another, setAnother] = useState<CodeState | null>(null); // "use another address" goes back a step
  if (state.step === "code" && another !== state) return <EnterCode key={state.email} email={state.email} onBack={() => setAnother(state)} />;
  return (
    <>
      <PageTitle>{joining ? "Your email" : "Sign in"}</PageTitle>
      <Lead>{joining ? "We send a code to it when you sign in. Nobody else here can see it." : "We send a 6-digit code to your email. There is no password."}</Lead>
      <form {...form} noValidate className="mt-6 flex flex-col gap-5">
        {joining ? <input type="hidden" name="joining" value="yes" /> : null}
        <Field id="email" name="email" type="email" label="Email address" autoComplete="email" required defaultValue={state.email} aria-invalid={state.message ? true : undefined} />
        <button type="submit" disabled={busy} className={`${primary} w-fit`}>{busy ? "Sending…" : "Send me a code"}</button>
        {state.message && !busy ? <Result ok={state.ok}>{state.message}</Result> : null}
      </form>
      {joining ? null : <PasskeySignIn />}
    </>
  );
}

function EnterCode({ email, onBack }: { email: string; onBack: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    start(async () => {
      const result = await confirmCode({ email, code });
      if (result) setMessage(result.message);
    });
  };
  return (
    <>
      <PageTitle>Check your email</PageTitle>
      <Lead>
        If <span className="break-all text-dna-ivory">{email}</span> can be used here, a code is on its way. Type it below, or open the link in the email.
      </Lead>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
        <Field id="code" name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus hint="It works once, for 10 minutes." className="max-w-44 font-dna-mono tracking-[0.2em] tabular-nums" />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className={primary}>{busy ? "Checking…" : "Confirm"}</button>
          <button type="button" onClick={onBack} className={quiet}>Send a new code</button>
        </div>
        {message && !busy ? <Result ok={false}>{message}</Result> : null}
      </form>
    </>
  );
}
