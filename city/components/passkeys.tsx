"use client";

import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Result, secondary } from "./parts";

const client = createAuthClient({ plugins: [passkeyClient()] });
const supported = () => typeof window !== "undefined" && "PublicKeyCredential" in window;

export function PasskeySignIn() {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const signIn = async () => {
    setState("busy");
    const result = supported() ? await client.signIn.passkey().catch(() => null) : null;
    // A full page load on purpose, so nothing from before signing in stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (result && !result.error) window.location.assign("/");
    else setState("failed");
  };
  return (
    <div className="mt-8 border-t border-dna-line-strong/40 pt-6">
      <button type="button" onClick={signIn} disabled={state === "busy"} className={secondary}>{state === "busy" ? "Waiting for your device…" : "Use a passkey"}</button>
      <div className="mt-3">{state === "failed" ? <Result ok={false}>The passkey didn’t work. Use your email instead.</Result> : null}</div>
    </div>
  );
}

export function AddPasskey() {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "added" | "failed">("idle");
  const add = async () => {
    setState("busy");
    const result = supported() ? await client.passkey.addPasskey().catch(() => null) : null;
    setState(result && !result.error ? "added" : "failed");
    router.refresh();
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <button type="button" onClick={add} disabled={state === "busy"} className={secondary}>{state === "busy" ? "Waiting for your device…" : "Add a passkey"}</button>
      {state === "added" ? <Result ok>Passkey added. Next time, choose “Use a passkey”.</Result> : null}
      {state === "failed" ? <Result ok={false}>No passkey was added. If you signed in more than a day ago, sign out and in again, then retry.</Result> : null}
    </div>
  );
}
