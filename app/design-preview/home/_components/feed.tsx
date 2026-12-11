"use client";

import { useId, useState } from "react";
import { Meridian } from "@/components/console/meridian";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { ACTIONS, APPROVAL, CONFIDENCE, OWNER_POSTS, SUGGESTIONS, type Confidence, type PostKind, type SampleAction, type SamplePost, type SampleSuggestion } from "./sample";

/**
 * Home as a feed (docs/social/feed.md §B–C), with sample data. The owner's
 * posts carry a champagne-gold hairline (human); the engine's cards a
 * sapphire hairline and the "Engine" label (machine). The engine works in
 * three tiers: autonomous (it acts, with Undo), policy (your rules) and
 * protected (an approval request with the one gold button). Nothing here is
 * saved or sent: the buttons only change this page.
 */

const KINDS: { id: PostKind; label: string; icon: IconName }[] = [
  { id: "thought", label: "Thought", icon: "edit" },
  { id: "diary", label: "Diary", icon: "calendar" },
  { id: "album", label: "Photos", icon: "palette" },
  { id: "music", label: "Music", icon: "play" },
  { id: "video", label: "Video", icon: "play" },
  { id: "project", label: "Project", icon: "projects" },
];

const KIND_WORD: Record<PostKind, string> = {
  thought: "Thought",
  diary: "Diary",
  album: "Photos",
  music: "Music",
  video: "Video",
  project: "Finished project",
};

/** "Private · this machine": the default, a shape and a word. */
function PrivateChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-dna-tag px-2 py-0.5 text-dna-xs text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
      <Icon name="shield" className="size-3.5" />
      Private · this machine
    </span>
  );
}

export function Composer() {
  const [kind, setKind] = useState<PostKind>("thought");
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const id = useId();
  return (
    <form
      aria-labelledby={`${id}-label`}
      className="dna-surface-raised rounded-dna-card p-4 md:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setNote("Preview only: nothing was saved.");
        setDraft("");
      }}
    >
      <label id={`${id}-label`} htmlFor={`${id}-text`} className="font-dna-serif text-dna-lg text-dna-ivory">
        Share anything
      </label>
      <textarea
        id={`${id}-text`}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setNote(null);
        }}
        rows={2}
        placeholder="A thought, a diary entry, photos, music, a video, something you finished…"
        className="mt-3 w-full resize-none rounded-dna-control bg-dna-base/60 p-3 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset placeholder:text-dna-titanium-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <fieldset className="flex flex-wrap gap-1">
          <legend className="sr-only">Kind of post</legend>
          {KINDS.map((k) => (
            <label
              key={k.id}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-dna-control px-2.5 py-1.5 text-dna-xs has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-dna-ivory",
                kind === k.id ? "bg-dna-overlay text-dna-ivory ring-1 ring-dna-line-strong ring-inset" : "text-dna-titanium hover:text-dna-ivory",
              )}
            >
              <input type="radio" name={`${id}-kind`} value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} className="sr-only" />
              <Icon name={k.icon} className="size-3.5" />
              {k.label}
            </label>
          ))}
        </fieldset>
        <span className="ml-auto flex items-center gap-2">
          <PrivateChip />
          <button type="submit" disabled={!draft.trim()} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm disabled:opacity-55">
            Post
          </button>
        </span>
      </div>
      <p className="mt-2 text-dna-xs text-dna-titanium" aria-live="polite">
        {note ?? "Every post stays on this machine. Publishing to the City will be a separate choice on each post, once the City exists."}
      </p>
    </form>
  );
}

function WhyLine({ why }: { why: string }) {
  return (
    <details className="group mt-3 text-dna-xs text-dna-titanium">
      <summary className="w-fit cursor-pointer rounded-dna-tag underline decoration-dna-line-strong underline-offset-[3px] hover:text-dna-ivory">
        Why am I seeing this?
      </summary>
      <p className="mt-1.5 text-dna-titanium">{why}</p>
    </details>
  );
}

function PostBody({ post }: { post: SamplePost }) {
  if (post.album) {
    return (
      <figure className="mt-3">
        <div role="img" aria-label={`${post.album.caption} (placeholder tiles in this preview)`} className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              aria-hidden
              className="aspect-[4/3] rounded-dna-control bg-dna-overlay ring-1 ring-dna-line-faint ring-inset"
              style={{ backgroundImage: `linear-gradient(${135 + i * 30}deg, rgb(235 229 216 / 0.06), transparent 60%)` }}
            />
          ))}
        </div>
        <figcaption className="mt-1.5 text-dna-xs text-dna-titanium">
          {post.album.caption} · <span className="font-dna-mono tabular-nums">+{post.album.count - 3}</span> more
        </figcaption>
      </figure>
    );
  }
  if (post.music) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
        <span className="flex size-9 items-center justify-center rounded-full ring-1 ring-dna-line-strong ring-inset">
          <Icon name="play" className="size-4 text-dna-ivory" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-dna-sm text-dna-ivory">{post.music.title}</span>
          <span className="font-dna-mono text-dna-xs text-dna-titanium tabular-nums">{post.music.length}</span>
        </span>
      </div>
    );
  }
  if (post.project) {
    return (
      <div className="mt-3 flex items-center gap-3 rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
        <Icon name="check" className="size-4 shrink-0 text-dna-ivory" />
        <span className="text-dna-sm text-dna-ivory">{post.project.name}</span>
        <span className="ml-auto font-dna-mono text-dna-xs text-dna-titanium tabular-nums">{post.project.done}</span>
      </div>
    );
  }
  return null;
}

export function OwnerPost({ post }: { post: SamplePost }) {
  return (
    <article
      aria-label={`Your ${KIND_WORD[post.kind].toLowerCase()} post, ${post.when}`}
      className="rounded-dna-card bg-dna-raised p-4 shadow-[inset_2px_0_0_var(--color-dna-gold),inset_0_0_0_1px_var(--color-dna-line-faint)] md:p-5"
    >
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dna-xs">
        <span className="font-semibold text-dna-ivory">You</span>
        <span className="text-dna-titanium">· {KIND_WORD[post.kind]} · {post.when}</span>
        <span className="ml-auto flex items-center gap-1.5">
          {post.neverAnalyse ? (
            <span className="inline-flex items-center gap-1.5 rounded-dna-tag px-2 py-0.5 text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
              <Icon name="ban" className="size-3.5" />
              Never analyse
            </span>
          ) : null}
          <PrivateChip />
        </span>
      </header>
      <p className="mt-2.5 text-dna-md leading-relaxed text-dna-ivory">{post.body}</p>
      <PostBody post={post} />
      <WhyLine why={post.why} />
    </article>
  );
}

export function ConfidenceGauge({ level }: { level: Confidence }) {
  const c = CONFIDENCE[level];
  return (
    <span className="inline-flex items-center gap-2 text-dna-xs text-dna-titanium">
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((step) => (
          <span key={step} className={cn("h-2 w-3 rounded-[1px]", step <= c.steps ? "bg-dna-ivory" : "ring-1 ring-dna-line-strong ring-inset")} />
        ))}
      </span>
      <span>
        <span className="font-medium text-dna-ivory">{c.word}</span> · {c.detail}
      </span>
    </span>
  );
}

/** The engine's voice: graphite, sapphire hairline, "Engine" label; never a person, never exclamation marks. */
export function EngineLabel({ when, kind = "suggestion" }: { when: string; kind?: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dna-xs">
      <Meridian size={14} ticks={false} />
      <span className="font-semibold tracking-wide text-dna-ivory uppercase">Engine</span>
      <span className="text-dna-titanium">· {kind} · {when}</span>
    </span>
  );
}

const machineEdge = "shadow-[inset_2px_0_0_var(--color-dna-sapphire),inset_0_0_0_1px_var(--color-dna-line-faint)]";

export function SuggestionCard({ suggestion }: { suggestion: SampleSuggestion }) {
  const [state, setState] = useState<"shown" | "done" | "snoozed" | "asking" | "dismissed">("shown");
  const [reason, setReason] = useState<string | null>(null);
  const headingId = useId();

  if (state !== "shown" && state !== "asking") {
    const words = {
      done: "Done inside your workspace, with Undo (preview: nothing was created).",
      snoozed: "Snoozed until tomorrow.",
      dismissed: reason ? `Dismissed. Noted: “${reason}”. Future suggestions will take this into account.` : "Dismissed.",
    } as const;
    return (
      <div role="status" className={cn("flex items-center gap-3 rounded-dna-card bg-dna-raised px-4 py-3 text-dna-sm text-dna-titanium", machineEdge)}>
        <Meridian size={14} ticks={false} />
        <span className="flex-1">{words[state]}</span>
        <button type="button" onClick={() => { setState("shown"); setReason(null); }} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs">
          Undo
        </button>
      </div>
    );
  }

  return (
    <article aria-labelledby={headingId} data-engine-card="suggestion" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={suggestion.when} />
      <p id={headingId} className="mt-2.5 text-dna-md leading-relaxed text-dna-ivory">{suggestion.body}</p>
      <div className="mt-3">
        <ConfidenceGauge level={suggestion.confidence} />
      </div>
      <div className="mt-3 rounded-dna-control bg-dna-base/50 p-3 ring-1 ring-dna-line-faint ring-inset">
        <p className="text-dna-xs font-semibold text-dna-titanium">Why: drawn from</p>
        <ul className="mt-1.5 flex flex-col gap-1">
          {suggestion.sources.map((s) => (
            <li key={s.label} className="text-dna-xs">
              <a href="#feed" className="text-dna-ivory underline decoration-dna-line-strong underline-offset-[3px] hover:decoration-dna-ivory">
                {s.label}
              </a>
              <span className="text-dna-titanium"> · {s.kind}</span>
            </li>
          ))}
        </ul>
      </div>
      {state === "asking" ? (
        <fieldset className="mt-4">
          <legend className="text-dna-xs text-dna-titanium">What was off? (optional)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Wrong", "Bad timing", "Too personal"].map((r) => (
              <button key={r} type="button" onClick={() => { setReason(r); setState("dismissed"); }} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
                {r}
              </button>
            ))}
            <button type="button" onClick={() => setState("dismissed")} className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-xs">
              Skip
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setState("done")} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm">
            <Icon name="check" className="size-4" />
            Do it: {suggestion.doIt}
          </button>
          <button type="button" onClick={() => setState("snoozed")} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
            Not now
          </button>
          <button type="button" onClick={() => setState("asking")} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
            Not helpful
          </button>
        </div>
      )}
    </article>
  );
}

function Sources({ title, sources }: { title: string; sources: { label: string; kind: string }[] }) {
  return (
    <div className="mt-3 rounded-dna-control bg-dna-base/50 p-3 ring-1 ring-dna-line-faint ring-inset">
      <p className="text-dna-xs font-semibold text-dna-titanium">{title}</p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {sources.map((s) => (
          <li key={s.label} className="text-dna-xs">
            <a href="#feed" className="text-dna-ivory underline decoration-dna-line-strong underline-offset-[3px] hover:decoration-dna-ivory">
              {s.label}
            </a>
            <span className="text-dna-titanium"> · {s.kind}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tier 1 or 2: something the engine already did inside your workspace, with its reason and Undo. */
export function ActionCard({ action }: { action: SampleAction }) {
  const [undone, setUndone] = useState(false);
  const [never, setNever] = useState(false);
  const headingId = useId();
  return (
    <article aria-labelledby={headingId} data-engine-card="action" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={action.when} kind={action.tier === "policy" ? "by your rule" : "did this for you"} />
      <p id={headingId} className={cn("mt-2.5 text-dna-md leading-relaxed text-dna-ivory", undone && "line-through decoration-dna-titanium")}>
        {action.body}
      </p>
      {action.rule ? (
        <p className="mt-2 text-dna-xs text-dna-titanium">
          Rule: <span className="text-dna-ivory">{action.rule}</span> · <a href="#knows" className="underline decoration-dna-line-strong underline-offset-[3px]">edit in Settings</a>
        </p>
      ) : null}
      <ul className="mt-3 flex flex-col gap-1 text-dna-sm text-dna-ivory">
        {action.done.map((d) => (
          <li key={d} className="flex items-start gap-2">
            <Icon name="check" className="mt-0.5 size-4 shrink-0 text-dna-titanium" />
            {d}
          </li>
        ))}
      </ul>
      <Sources title="Why: drawn from" sources={action.sources} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {undone ? (
          <p role="status" className="text-dna-sm text-dna-ivory">
            Undone (preview). It stays in Activity as “undone”.{" "}
            <button type="button" onClick={() => setUndone(false)} className="underline decoration-dna-line-strong underline-offset-[3px]">
              Redo
            </button>
          </p>
        ) : (
          <button type="button" onClick={() => setUndone(true)} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm">
            <Icon name="refresh" className="size-4" />
            Undo
          </button>
        )}
        {never ? (
          <p role="status" className="text-dna-xs text-dna-titanium">Noted in “What the engine knows”: it won’t do this on its own again.</p>
        ) : (
          <button type="button" onClick={() => setNever(true)} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
            Don’t do this on its own again
          </button>
        )}
      </div>
      <p className="mt-3 text-dna-xs text-dna-titanium">Logged in Activity with its reason · undoable for 7 days</p>
    </article>
  );
}

/** Tier 3: a protected action. Nothing happens until the owner approves this one request. */
export function ApprovalCard() {
  const [answer, setAnswer] = useState<"pending" | "approved" | "declined">("pending");
  const headingId = useId();
  return (
    <article aria-labelledby={headingId} data-engine-card="approval" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={APPROVAL.when} kind="needs your yes" />
      <p id={headingId} className="mt-2.5 text-dna-md leading-relaxed text-dna-ivory">{APPROVAL.body}</p>
      <dl className="mt-3 flex flex-col gap-2 rounded-dna-control bg-dna-base/50 p-3 text-dna-sm ring-1 ring-dna-line-strong ring-inset">
        <div>
          <dt className="text-dna-xs font-semibold text-dna-titanium">It wants to</dt>
          <dd className="text-dna-ivory">{APPROVAL.wants}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-dna-xs font-semibold text-dna-amber">
            <Icon name="alert" className="size-3.5" />
            Leaves this machine
          </dt>
          <dd className="text-dna-ivory">{APPROVAL.leaves}</dd>
        </div>
      </dl>
      <Sources title="Why: drawn from" sources={APPROVAL.sources} />
      {answer === "pending" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAnswer("approved")} className="dna-btn dna-btn-primary">
            Approve this once
          </button>
          <button type="button" onClick={() => setAnswer("declined")} className="dna-btn dna-btn-secondary">
            Decline
          </button>
        </div>
      ) : (
        <p role="status" className="mt-4 text-dna-sm text-dna-ivory">
          {answer === "approved" ? "Approved once (preview: nothing was sent)." : "Declined. Nothing left this machine."}{" "}
          <button type="button" onClick={() => setAnswer("pending")} className="underline decoration-dna-line-strong underline-offset-[3px]">
            Back
          </button>
        </p>
      )}
      <p className="mt-3 text-dna-xs text-dna-titanium">
        Protected: sharing off the machine, publishing, messaging people, spending, deleting and anything irreversible always wait for you.
      </p>
    </article>
  );
}

/** The feed, ranked by relevance to you, with an end (no infinite scroll). */
export function Feed() {
  const [first, second] = SUGGESTIONS;
  const [p1, p2, p3, p4, p5] = OWNER_POSTS;
  return (
    <ol className="flex flex-col gap-4" aria-label="Your feed, most relevant first">
      <li><ActionCard action={ACTIONS[0]} /></li>
      <li><ApprovalCard /></li>
      <li><SuggestionCard suggestion={first} /></li>
      <li><OwnerPost post={p1} /></li>
      <li><OwnerPost post={p2} /></li>
      <li><ActionCard action={ACTIONS[1]} /></li>
      <li><SuggestionCard suggestion={second} /></li>
      <li><OwnerPost post={p3} /></li>
      <li><OwnerPost post={p4} /></li>
      <li><OwnerPost post={p5} /></li>
      <li className="flex flex-col items-center gap-3 py-6 text-center">
        <Meridian size={24} ticks={false} />
        <p className="font-dna-serif text-dna-lg text-dna-ivory">You’re up to date</p>
        <button type="button" className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-sm">Show earlier</button>
      </li>
    </ol>
  );
}
