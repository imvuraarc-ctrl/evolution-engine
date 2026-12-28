"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/feedback/toast";
import { Meridian } from "@/components/console/meridian";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { ActionState } from "@/lib/action-state";
import type { Confidence } from "@/lib/domain/engine";
import {
  approveRequestAction,
  declineRequestAction,
  deletePostAction,
  dismissSuggestionAction,
  doSuggestionAction,
  neverOnItsOwnAction,
  redoActionAction,
  restoreSuggestionAction,
  setPostAnalysableAction,
  snoozeSuggestionAction,
  undoActionAction,
} from "@/app/(workspace)/engine-actions";
import { markTaskDoneAction, reopenTaskAction } from "@/app/(workspace)/agents/actions";
import { ConfidenceGauge, EngineLabel, humanEdge, machineEdge, PrivateChip, Sources, WhyLine, type SourceLink } from "./parts";

/* ---------------- view models (built on the server, real data only) ---------------- */

export type MediaView = { id: string; kind: "image" | "audio" | "video"; url: string };
export type PostView = {
  id: string;
  kindLabel: string;
  body: string;
  when: string;
  projectName: string | null;
  analysable: boolean;
  careFlag: boolean;
  media: MediaView[];
  why: string;
};
export type SuggestionView = { id: string; body: string; when: string; confidence: Confidence; doIt: string | null; sources: SourceLink[]; why: string };
export type ActionView = { id: string; tier: "autonomous" | "policy"; summary: string; reason: string; when: string; rule: string | null; sources: SourceLink[]; canUndo: boolean; undone: boolean; /** The task it created, while the owner can tick it off or reopen it. */ task: { id: string; done: boolean } | null; why: string };
export type ApprovalView = { id: string; summary: string; reason: string; leavesMachine: boolean; when: string; status: string; outcome: string | null; sources: SourceLink[]; why: string };

/** Runs a Server Action with pending state, a toast, and a refresh of the page's data. */
function useServerAction() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (action: () => Promise<ActionState>, onSuccess?: () => void) =>
    start(async () => {
      const result = await action();
      if (result.status === "success") {
        toast.success(result.message);
        onSuccess?.();
      } else if (result.status === "error") toast.error(result.message);
      router.refresh();
    });
  return { pending, run };
}

/* ---------------- the owner's posts (gold hairline) ---------------- */

function Media({ post }: { post: PostView }) {
  if (post.media.length === 0) return null;
  const images = post.media.filter((m) => m.kind === "image");
  if (images.length > 0) {
    return (
      <div className={cn("mt-3 grid gap-1.5", images.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3")}>
        {images.map((m, index) => (
          // Local files served from this machine; no image optimisation service involved.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={m.id}
            src={m.url}
            alt={post.body ? `Photo ${index + 1} of ${images.length}: ${post.body.slice(0, 80)}` : `Photo ${index + 1} of ${images.length}`}
            loading="lazy"
            className={cn("w-full rounded-dna-control bg-dna-overlay object-cover ring-1 ring-dna-line-faint", images.length === 1 ? "max-h-[28rem]" : "aspect-[4/3]")}
          />
        ))}
      </div>
    );
  }
  const media = post.media[0];
  return media.kind === "audio" ? (
    <audio controls preload="metadata" src={media.url} className="mt-3 w-full" aria-label={post.body ? `Music: ${post.body.slice(0, 80)}` : "Music"} />
  ) : (
    <video controls preload="metadata" src={media.url} className="mt-3 max-h-[28rem] w-full rounded-dna-control bg-dna-base" aria-label={post.body ? `Video: ${post.body.slice(0, 80)}` : "Video"} />
  );
}

export function OwnerPost({ post }: { post: PostView }) {
  const { pending, run } = useServerAction();
  const confirm = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <article id={`post-${post.id}`} aria-label={`Your ${post.kindLabel.toLowerCase()} post, ${post.when}`} data-post-card className={cn("scroll-mt-24 rounded-dna-card bg-dna-raised p-4 md:p-5", humanEdge)}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-dna-xs">
        <span className="font-semibold text-dna-ivory">You</span>
        <span className="text-dna-titanium">
          · {post.kindLabel}
          {post.projectName ? ` · ${post.projectName}` : ""} · {post.when}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          {!post.analysable ? (
            <span className="inline-flex items-center gap-1.5 rounded-dna-tag px-2 py-0.5 text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
              <Icon name="ban" className="size-3.5" />
              Never analyse
            </span>
          ) : null}
          <PrivateChip />
        </span>
      </header>
      {post.body ? <p className="mt-2.5 text-dna-md leading-relaxed break-words whitespace-pre-wrap text-dna-ivory">{post.body}</p> : null}
      <Media post={post} />
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <WhyLine why={post.why} />
        <span className="ml-auto flex items-center gap-1">
          {!post.careFlag ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setPostAnalysableAction(post.id, !post.analysable))}
              className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs"
            >
              {post.analysable ? "Never analyse" : "Let the engine read it"}
            </button>
          ) : null}
          <button type="button" disabled={pending} onClick={() => confirm.current?.showModal()} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs">
            Delete
          </button>
        </span>
      </div>
      <dialog ref={confirm} aria-labelledby={titleId} className="dna-surface-overlay m-auto w-[min(26rem,calc(100vw-2rem))] rounded-dna-overlay p-6 text-dna-ivory backdrop:bg-black/55">
        <h2 id={titleId} className="text-dna-md font-semibold">
          Delete this post?
        </h2>
        <p className="mt-2 text-dna-sm text-dna-titanium">It is removed from this machine with its files. This can&rsquo;t be undone.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => confirm.current?.close()} className="dna-btn dna-btn-secondary">
            Keep it
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => deletePostAction(post.id), () => confirm.current?.close())}
            className="dna-btn dna-btn-primary"
          >
            Delete post
          </button>
        </div>
      </dialog>
    </article>
  );
}

/* ---------------- the engine's cards (machine hairline) ---------------- */

function AnsweredLine({ text, undoLabel, onUndo, pending }: { text: string; undoLabel: string; onUndo: () => void; pending: boolean }) {
  return (
    <div role="status" className={cn("flex items-center gap-3 rounded-dna-card bg-dna-raised px-4 py-3 text-dna-sm text-dna-titanium", machineEdge)}>
      <Meridian size={14} ticks={false} />
      <span className="flex-1">{text}</span>
      <button type="button" disabled={pending} onClick={onUndo} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs">
        {undoLabel}
      </button>
    </div>
  );
}

const REASONS = [
  { id: "wrong", label: "Wrong" },
  { id: "timing", label: "Bad timing" },
  { id: "too_personal", label: "Too personal" },
] as const;

export function SuggestionCard({ suggestion }: { suggestion: SuggestionView }) {
  const [state, setState] = useState<"shown" | "asking" | "snoozed" | "dismissed">("shown");
  const [reason, setReason] = useState<string | null>(null);
  const { pending, run } = useServerAction();
  const headingId = useId();

  if (state === "snoozed" || state === "dismissed") {
    return (
      <AnsweredLine
        pending={pending}
        text={state === "snoozed" ? "Snoozed until tomorrow." : reason ? `Dismissed. Noted: “${reason}”. Future suggestions will take this into account.` : "Dismissed."}
        undoLabel="Undo"
        onUndo={() => run(() => restoreSuggestionAction(suggestion.id), () => setState("shown"))}
      />
    );
  }

  return (
    <article aria-labelledby={headingId} data-engine-card="suggestion" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={suggestion.when} kind="suggestion" />
      <p id={headingId} className="mt-2.5 text-dna-md leading-relaxed text-dna-ivory">
        {suggestion.body}
      </p>
      <div className="mt-3">
        <ConfidenceGauge level={suggestion.confidence} />
      </div>
      <Sources sources={suggestion.sources} />
      {state === "asking" ? (
        <fieldset className="mt-4">
          <legend className="text-dna-xs text-dna-titanium">What was off? (optional)</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button
                key={r.id}
                type="button"
                disabled={pending}
                onClick={() => run(() => dismissSuggestionAction(suggestion.id, r.id), () => (setReason(r.label), setState("dismissed")))}
                className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs"
              >
                {r.label}
              </button>
            ))}
            <button type="button" disabled={pending} onClick={() => run(() => dismissSuggestionAction(suggestion.id, null), () => setState("dismissed"))} className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-xs">
              Skip
            </button>
          </div>
        </fieldset>
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={pending} onClick={() => run(() => doSuggestionAction(suggestion.id))} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm">
            <Icon name="check" className="size-4" />
            {suggestion.doIt ? `Do it: ${suggestion.doIt}` : "Done"}
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => snoozeSuggestionAction(suggestion.id), () => setState("snoozed"))} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
            Not now
          </button>
          <button type="button" disabled={pending} onClick={() => setState("asking")} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
            Not helpful
          </button>
        </div>
      )}
      <WhyLine why={suggestion.why} />
    </article>
  );
}

/** Tier 1 or 2: something the engine already did inside your workspace, with its reason and Undo. */
export function ActionCard({ action }: { action: ActionView }) {
  const { pending, run } = useServerAction();
  const [never, setNever] = useState(false);
  const headingId = useId();
  return (
    <article aria-labelledby={headingId} data-engine-card="action" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={action.when} kind={action.tier === "policy" ? "by your rule" : "did this for you"} />
      <p id={headingId} className={cn("mt-2.5 text-dna-md leading-relaxed text-dna-ivory", action.undone && "line-through decoration-dna-titanium")}>
        {action.summary}
      </p>
      {action.rule ? (
        <p className="mt-2 text-dna-xs text-dna-titanium">
          Rule: <span className="text-dna-ivory">{action.rule}</span> ·{" "}
          <a href="/settings#engine" className="underline decoration-dna-line-strong underline-offset-[3px]">
            edit in Settings
          </a>
        </p>
      ) : null}
      <p className="mt-2 text-dna-sm text-dna-titanium">
        <span className="text-dna-xs font-semibold">Why: </span>
        {action.reason}
      </p>
      <Sources title="Drawn from" sources={action.sources} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {action.undone ? (
          <p role="status" className="text-dna-sm text-dna-ivory">
            Undone. It stays in Activity as “undone”.{" "}
            <button type="button" disabled={pending} onClick={() => run(() => redoActionAction(action.id))} className="underline decoration-dna-line-strong underline-offset-[3px]">
              Redo
            </button>
          </p>
        ) : action.task?.done ? (
          <p role="status" className="flex flex-wrap items-center gap-x-2 text-dna-sm text-dna-ivory">
            <Icon name="check" className="size-4" />
            You finished this.
            <button type="button" disabled={pending} onClick={() => run(() => reopenTaskAction(action.task!.id))} className="underline decoration-dna-line-strong underline-offset-[3px]">
              Reopen
            </button>
          </p>
        ) : (
          <>
            {action.task ? (
              <button type="button" disabled={pending} onClick={() => run(() => markTaskDoneAction(action.task!.id))} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm">
                <Icon name="check" className="size-4" />
                I’ve done this
              </button>
            ) : null}
            {action.canUndo ? (
              <button type="button" disabled={pending} onClick={() => run(() => undoActionAction(action.id))} className="dna-btn dna-btn-secondary px-3.5 py-2 text-dna-sm">
                <Icon name="refresh" className="size-4" />
                Undo
              </button>
            ) : null}
          </>
        )}
        {action.tier === "autonomous" ? (
          never ? (
            <p role="status" className="text-dna-xs text-dna-titanium">
              Noted in “What the engine knows”: it won’t do this on its own again.
            </p>
          ) : (
            <button type="button" disabled={pending} onClick={() => run(() => neverOnItsOwnAction(action.id), () => setNever(true))} className="dna-btn dna-btn-quiet px-3 py-2 text-dna-sm">
              Don’t do this on its own again
            </button>
          )
        ) : null}
      </div>
      <p className="mt-3 text-dna-xs text-dna-titanium">{(action.canUndo && !action.task?.done) || action.undone ? "Logged in Activity with its reason · undoable for 7 days" : "Logged in Activity with its reason"}</p>
      <WhyLine why={action.why} />
    </article>
  );
}

/** Tier 3: a protected action. Nothing happens until the owner approves this one request. */
export function ApprovalCard({ approval }: { approval: ApprovalView }) {
  const { pending, run } = useServerAction();
  const headingId = useId();
  return (
    <article aria-labelledby={headingId} data-engine-card="approval" className={cn("rounded-dna-card bg-dna-raised p-4 md:p-5", machineEdge)}>
      <EngineLabel when={approval.when} kind="needs your yes" />
      <p id={headingId} className="mt-2.5 text-dna-md leading-relaxed text-dna-ivory">
        {approval.reason}
      </p>
      <dl className="mt-3 flex flex-col gap-2 rounded-dna-control bg-dna-base/50 p-3 text-dna-sm ring-1 ring-dna-line-strong ring-inset">
        <div>
          <dt className="text-dna-xs font-semibold text-dna-titanium">It wants to</dt>
          <dd className="text-dna-ivory">{approval.summary}</dd>
        </div>
        {approval.leavesMachine ? (
          <div>
            <dt className="flex items-center gap-1.5 text-dna-xs font-semibold text-dna-amber">
              <Icon name="alert" className="size-3.5" />
              Leaves this machine
            </dt>
            <dd className="text-dna-ivory">Only what is described above, once. Thoughts and diary entries never leave.</dd>
          </div>
        ) : null}
      </dl>
      <Sources sources={approval.sources} />
      {approval.status === "pending" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={pending} aria-busy={pending} onClick={() => run(() => approveRequestAction(approval.id))} className="dna-btn dna-btn-primary">
            {pending ? "Working…" : "Approve this once"}
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => declineRequestAction(approval.id))} className="dna-btn dna-btn-secondary">
            Decline
          </button>
        </div>
      ) : (
        <p role="status" className="mt-4 text-dna-sm text-dna-ivory">
          {approval.outcome ?? (approval.status === "approved" ? "Approved once." : "Declined. Nothing left this machine.")}
        </p>
      )}
      <p className="mt-3 text-dna-xs text-dna-titanium">Protected: sharing off the machine, publishing, messaging people, spending, deleting and anything irreversible always wait for you.</p>
      <WhyLine why={approval.why} />
    </article>
  );
}
