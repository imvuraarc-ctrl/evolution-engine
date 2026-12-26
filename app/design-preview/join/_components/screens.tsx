"use client";

import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { checkAge, checkHandle, OUTSIDE_US, STATES } from "./rules";

/** The seven screens of /design-preview/join. State lives in the page only; nothing is saved or sent. */

const control =
  "h-11 w-full min-w-0 rounded-dna-control bg-dna-base px-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset placeholder:text-dna-titanium aria-[invalid=true]:ring-dna-oxide";
const primary = "dna-btn dna-btn-primary";
const secondary = "dna-btn dna-btn-secondary";
const quiet = "dna-btn dna-btn-quiet px-2.5";

function Title({ children }: { children: ReactNode }) {
  return <h3 className="font-dna-serif text-dna-xl font-medium text-balance text-dna-ivory">{children}</h3>;
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-2 max-w-lg text-dna-sm text-dna-titanium">{children}</p>;
}

function Field({ id, label, hint, className, ...input }: { id: string; label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={control} {...input} />
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-dna-xs text-dna-titanium">{hint}</p> : null}
    </div>
  );
}

/** A result in words with a shape beside it, never colour alone. */
function Result({ tone, children }: { tone: "ok" | "attention" | "error"; children: ReactNode }) {
  const look = { ok: ["✓", "text-dna-ivory"], attention: ["!", "text-dna-amber"], error: ["×", "text-dna-oxide"] }[tone];
  return (
    <p role="status" className={cn("flex items-start gap-2 text-dna-sm", look[1])}>
      <span aria-hidden="true" className="font-semibold">{look[0]}</span>
      <span>{children}</span>
    </p>
  );
}

export function Arrive() {
  return (
    <div className="py-4 md:py-10">
      <h3 className="max-w-xl font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">A place for your life and your work.</h3>
      <Lead>Write, keep a Room of your own, and decide what you share. No ads, no follower counts, and nothing to install.</Lead>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <a href="#about-you" className={primary}>Create your account</a>
        <a href="#email" className={secondary}>Sign in</a>
      </div>
      <p className="mt-6 text-dna-xs text-dna-titanium">In testing now: you need an invitation. Evo Engine is made by Imvura.</p>
    </div>
  );
}

export function AboutYou() {
  const [result, setResult] = useState<"ok" | "refused" | "invalid" | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = (name: string) => Number(data.get(name) || 0);
    const age = checkAge(number("month"), number("day"), number("year"), new Date());
    setResult(age !== "ok" || !data.get("state") ? (age === "refused" ? "refused" : "invalid") : data.get("state") === OUTSIDE_US ? "refused" : "ok");
  };
  return (
    <form onSubmit={submit} onChange={() => setResult(null)} noValidate className="max-w-lg">
      <Title>Two questions first</Title>
      <fieldset className="mt-5">
        <legend className="mb-1.5 text-dna-sm font-medium text-dna-ivory">When were you born?</legend>
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-3">
          {[["month", "Month", 2], ["day", "Day", 2], ["year", "Year", 4]].map(([name, label, length]) => (
            <div key={name}>
              <label htmlFor={`born-${name}`} className="mb-1 block text-dna-xs text-dna-titanium">{label}</label>
              <input id={`born-${name}`} name={String(name)} inputMode="numeric" autoComplete={`bday-${name}`} maxLength={Number(length)} className={cn(control, "font-dna-mono tabular-nums")} />
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mt-5">
        <label htmlFor="state" className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">Where do you live?</label>
        <select id="state" name="state" defaultValue="" className={control}>
          <option value="" disabled>Choose a state</option>
          {STATES.map((s) => <option key={s}>{s}</option>)}
          <option>{OUTSIDE_US}</option>
        </select>
      </div>
      <div className="mt-6 flex flex-col gap-4">
        <button type="submit" className={cn(primary, "w-fit")}>Continue</button>
        {result === "ok" ? <Result tone="ok">Thank you. Next, your email.</Result> : null}
        {result === "refused" ? <Result tone="attention">We can’t open an account with these details. We haven’t kept them.</Result> : null}
        {result === "invalid" ? <Result tone="error">Please enter a full date of birth and choose where you live.</Result> : null}
      </div>
    </form>
  );
}

export function CheckEmail() {
  const [passkey, setPasskey] = useState(false);
  return (
    <div className="max-w-lg">
      <Title>Check your email</Title>
      <Lead>We sent a link and a code to <span className="text-dna-ivory">sample@example.com</span>. Open the link, or type the code here.</Lead>
      <div className="mt-5 flex flex-wrap items-end gap-3">
        <Field id="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="w-44" placeholder="000000" />
        <button type="button" className={primary}>Confirm</button>
      </div>
      <button type="button" className={cn(quiet, "mt-2 -ml-2.5")}>Send a new code</button>
      <div className="mt-6 border-t border-dna-line-faint pt-5">
        <h4 className="text-dna-md font-semibold text-dna-ivory">Skip the email next time</h4>
        <p className="mt-1 text-dna-sm text-dna-titanium">Add a passkey and sign in with your fingerprint, face or device PIN. Those stay on your device.</p>
        <div className="mt-4 min-h-10">
          {passkey ? <Result tone="ok">Passkey added on this device.</Result> : <button type="button" onClick={() => setPasskey(true)} className={secondary}>Add a passkey</button>}
        </div>
      </div>
    </div>
  );
}

export function ChooseName() {
  const [handle, setHandle] = useState("slow_press");
  const [room, setRoom] = useState("The Paper Room");
  const check = checkHandle(handle);
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <Title>What should we call you?</Title>
        <div className="mt-5 flex flex-col gap-5">
          <div>
            <Field id="handle" label="Handle" value={handle} aria-invalid={!check.ok} autoCapitalize="none" spellCheck={false} maxLength={20} onChange={(e) => setHandle(e.target.value.toLowerCase())} />
            <div className="mt-2"><Result tone={check.ok ? "ok" : "error"}>{check.message}</Result></div>
          </div>
          <Field id="room-name" label="Room name" value={room} maxLength={40} onChange={(e) => setRoom(e.target.value)} hint="You can change this later." />
          <button type="button" disabled={!check.ok || !room.trim()} className={cn(primary, "w-fit")}>Open my Room</button>
        </div>
      </div>
      <div>
        <h4 className="text-dna-sm font-medium text-dna-titanium">What others will see</h4>
        <div className="mt-3 rounded-dna-card border border-dna-line-faint bg-dna-base p-5">
          <p className="font-dna-serif text-dna-lg font-medium break-words text-dna-ivory">{room.trim() || "Room name"}</p>
          <p className="mt-1 text-dna-sm break-all text-dna-titanium">@{handle || "handle"}</p>
          <p className="mt-4 text-dna-sm text-dna-titanium">No story yet.</p>
        </div>
      </div>
    </div>
  );
}

const FIRST_POST = "Bound my first set of six notebooks today. Waxing the thread first stopped it tangling.";

export function MyRoom() {
  const [draft, setDraft] = useState("");
  const [posts, setPosts] = useState([FIRST_POST]);
  const [note, setNote] = useState<"shown" | "hidden" | "reported">("shown");
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-dna-serif text-dna-2xl font-medium text-dna-ivory">The Paper Room</h3>
          <p className="text-dna-sm text-dna-titanium">@slow_press · open to invited testers only</p>
        </div>
        <button type="button" className={secondary}>Edit Room</button>
      </div>
      <p className="mt-4 max-w-xl text-dna-sm text-dna-ivory">I bind books by hand and write down what works, so the next person can start further along.</p>
      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label htmlFor="post" className="mb-1.5 block text-dna-sm font-medium text-dna-ivory">Write a post</label>
          <textarea id="post" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={5000} className={cn(control, "h-24 resize-y py-2.5")} />
          <button type="button" disabled={!draft.trim()} onClick={() => { setPosts([draft.trim(), ...posts]); setDraft(""); }} className={cn(primary, "mt-3")}>Publish to my Room</button>
          <ul className="mt-6 flex flex-col gap-3">
            {posts.map((post, i) => (
              <li key={posts.length - i} className="rounded-dna-control border-r-[1.5px] border-r-dna-gold bg-dna-base p-4 text-dna-sm break-words text-dna-ivory">{post}</li>
            ))}
          </ul>
        </div>
        <div className="min-w-0">
          <h4 className="text-dna-md font-semibold text-dna-ivory">Notes on the door</h4>
          <div className="mt-3 rounded-dna-control bg-dna-base p-4">
            {note === "shown" ? (
              <>
                <p className="text-dna-sm text-dna-ivory">Which thread do you use? Mine keeps snapping.</p>
                <p className="mt-1 text-dna-xs text-dna-titanium">@jordan, a sample visitor</p>
                <div className="mt-2 -ml-2.5 flex gap-1">
                  <button type="button" onClick={() => setNote("hidden")} className={quiet}>Hide</button>
                  <button type="button" onClick={() => setNote("reported")} className={quiet}>Report</button>
                </div>
              </>
            ) : (
              <>
                <Result tone="ok">{note === "hidden" ? "Hidden from your Room." : "Reported and hidden while it’s reviewed."}</Result>
                <button type="button" onClick={() => setNote("shown")} className={cn(quiet, "mt-1 -ml-2.5")}>Undo</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const SHARED = ["Handle and Room name", "Your story", "Post: Bound my first set of six notebooks"];

export function Sharing() {
  const [items, setItems] = useState(SHARED);
  const [deleting, setDeleting] = useState(false);
  return (
    <div>
      <Title>What you share</Title>
      <ul className="mt-5 divide-y divide-dna-line-faint">
        {items.map((item) => (
          <li key={item} className="flex min-h-14 items-center justify-between gap-3 py-2">
            <span className="min-w-0 text-dna-sm text-dna-ivory">{item}</span>
            {item === SHARED[0] ? (
              <span className="shrink-0 text-dna-xs text-dna-titanium">Needed for a Room</span>
            ) : (
              <button type="button" onClick={() => setItems(items.filter((i) => i !== item))} aria-label={`Stop sharing: ${item}`} className={cn(quiet, "shrink-0")}>Stop sharing</button>
            )}
          </li>
        ))}
      </ul>
      {items.length < SHARED.length ? <button type="button" onClick={() => setItems(SHARED)} className={cn(quiet, "-ml-2.5")}>Undo</button> : null}
      <div className="mt-6 flex flex-wrap gap-3 border-t border-dna-line-faint pt-5">
        <button type="button" className={secondary}>Download everything</button>
        {deleting ? null : <button type="button" onClick={() => setDeleting(true)} className={secondary}>Delete my account</button>}
      </div>
      {deleting ? (
        <div className="mt-5 rounded-dna-control bg-dna-base p-4">
          <p className="text-dna-sm text-dna-ivory">Delete your account and everything in it? This can’t be undone.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className={primary}>Delete it all</button>
            <button type="button" onClick={() => setDeleting(false)} className={secondary}>Keep my account</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function LinkEngine() {
  const [linked, setLinked] = useState(false);
  return (
    <div className="max-w-xl">
      <Title>{linked ? "Your engine is linked" : "Link the engine on your computer"}</Title>
      {linked ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-dna-control bg-dna-base p-4">
            <div>
              <p className="text-dna-sm font-medium text-dna-ivory">Home computer</p>
              <p className="text-dna-xs text-dna-titanium">Linked today. It can’t publish without your yes.</p>
            </div>
            <button type="button" onClick={() => setLinked(false)} className={secondary}>Unlink</button>
          </div>
        </>
      ) : (
        <>
          <Lead>In Evo Engine on your computer, open Settings, choose Link to my account, and type this code. It works once, for 10 minutes.</Lead>
          <p className="mt-5 w-fit rounded-dna-control bg-dna-base px-5 py-3 font-dna-mono text-dna-xl tracking-[0.12em] text-dna-ivory">K7Q4-M2XD</p>
          <button type="button" onClick={() => setLinked(true)} className={cn(secondary, "mt-5")}>Show it linked</button>
        </>
      )}
    </div>
  );
}
