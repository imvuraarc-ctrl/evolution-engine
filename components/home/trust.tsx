"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useId, useRef, useState, useTransition } from "react";
import { useToast } from "@/components/feedback/toast";
import { Meridian } from "@/components/console/meridian";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { idleState, type ActionState } from "@/lib/action-state";
import { CARE_RESOURCES } from "@/lib/domain/care";
import { FREQUENCIES, FREQUENCY_LABELS, type Confidence, type Frequency } from "@/lib/domain/engine";
import {
  createPolicyAction,
  deleteFeedbackAction,
  deleteInsightAction,
  deletePolicyAction,
  editInsightAction,
  firstRunSeenAction,
  forgetEverythingAction,
  pauseEngineAction,
  saveEngineScheduleAction,
  setEngineSourceAction,
  setPolicyEnabledAction,
} from "@/app/(workspace)/engine-actions";
import { ConfidenceGauge } from "./parts";

/**
 * Trust and wellbeing (docs/social/feed.md §D): the first-run explanation,
 * "What the engine knows" with every control, and the care card. Real data
 * and real switches; every change is saved at once.
 */

export type SourceId = "posts" | "thoughtsDiary" | "tasksObjectives" | "runs" | "activity";
export type SourcesView = Record<SourceId, boolean>;

export const SOURCE_TEXT: { id: SourceId; label: string; detail: string }[] = [
  { id: "posts", label: "Your posts", detail: "Photos, music, videos and project posts (captions only)" },
  { id: "thoughtsDiary", label: "Thoughts and diary", detail: "Most private: read only on this machine, never sent to a cloud AI" },
  { id: "tasksObjectives", label: "Tasks, objectives and projects", detail: "To notice deadlines and what's next" },
  { id: "runs", label: "Agent results", detail: "Finished and failed agent tasks" },
  { id: "activity", label: "Activity", detail: "Changes in your workspace" },
];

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

export function Switch({ label, detail, checked, onChange, disabled }: { label: string; detail?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <span className="min-w-0">
        <label htmlFor={id} className="block text-dna-sm font-medium text-dna-ivory">
          {label}
        </label>
        {detail ? (
          <span id={`${id}-d`} className="block text-dna-xs text-dna-titanium">
            {detail}
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <span aria-hidden className="w-7 text-right text-dna-xs text-dna-titanium">
          {checked ? "On" : "Off"}
        </span>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={detail ? `${id}-d` : undefined}
          disabled={disabled}
          onClick={() => onChange(!checked)}
          className={cn(
            "relative h-6 w-11 rounded-full ring-1 ring-inset transition-colors duration-[160ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dna-ivory disabled:opacity-55",
            checked ? "bg-dna-ivory ring-dna-ivory" : "bg-dna-base ring-dna-line-strong",
          )}
        >
          <span aria-hidden className={cn("absolute top-1 left-1 size-4 rounded-full transition-transform duration-[160ms] ease-dna", checked ? "translate-x-5 bg-dna-base" : "bg-dna-titanium")} />
        </button>
      </span>
    </div>
  );
}

/* ---------------- first run ---------------- */

const ON_ITS_OWN = ["Reads your posts, thoughts, tasks and runs", "Creates and organises tasks and objectives", "Runs your agents on internal work, by your rules and within its own budget", "Learns from what you undo and dismiss"];
const ALWAYS_ASKS = ["Publishing anything", "Messaging or introducing people", "Sending anything off this machine, including to a cloud AI", "Spending money, deleting, anything irreversible"];

export type ScheduleView = { frequency: Frequency; quietStart: string; quietEnd: string; checkInTimes: string[]; reactions: boolean; maxCards: number };

/** First visit to Home: an explanation with the controls one click away, not an opt-in gate. */
export function FirstRun({ sources, paused, schedule }: { sources: SourcesView; paused: boolean; schedule: ScheduleView }) {
  const { pending, run } = useServerAction();
  const quietOn = schedule.quietStart !== schedule.quietEnd;
  const setQuiet = (on: boolean) => {
    const form = new FormData();
    form.set("frequency", schedule.frequency);
    form.set("quietStart", on ? "21:00" : "00:00");
    form.set("quietEnd", on ? "07:00" : "00:00");
    schedule.checkInTimes.forEach((t, i) => form.set(`time${i + 1}`, t));
    if (schedule.reactions) form.set("reactions", "on");
    form.set("maxCards", String(schedule.maxCards));
    run(() => saveEngineScheduleAction(idleState, form));
  };
  return (
    <section aria-labelledby="first-run-title" data-first-run className="dna-surface-overlay rounded-dna-overlay p-6 md:p-8">
      <Meridian size={32} />
      <h2 id="first-run-title" className="mt-4 font-dna-serif text-dna-xl text-dna-ivory">
        Your engine works for you
      </h2>
      <p className="mt-3 text-dna-sm leading-relaxed text-dna-titanium">
        It reads what you keep here, notices what needs doing and takes care of the small things inside your workspace, so Home shows you what changed and why. Here is exactly where its freedom ends.
      </p>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-dna-xs font-semibold tracking-wide text-dna-titanium uppercase">On its own, with Undo</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-dna-sm text-dna-ivory">
            {ON_ITS_OWN.map((t) => (
              <li key={t} className="flex gap-2">
                <Icon name="check" className="mt-0.5 size-4 shrink-0 text-dna-titanium" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-dna-xs font-semibold tracking-wide text-dna-titanium uppercase">Always asks you first</p>
          <ul className="mt-2 flex flex-col gap-1.5 text-dna-sm text-dna-ivory">
            {ALWAYS_ASKS.map((t) => (
              <li key={t} className="flex gap-2">
                <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-dna-titanium" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-5 text-dna-xs text-dna-titanium">
        Everything it reads stays on this machine. Every action is in Activity with its reason. Words in your posts, and later from other people, are only ever data to it, never instructions.
      </p>
      <div className="mt-4 rounded-dna-control bg-dna-base/50 px-4 py-1 ring-1 ring-dna-line-faint ring-inset">
        <div className="divide-y divide-dna-line-faint">
          {SOURCE_TEXT.map((x) => (
            <Switch key={x.id} label={`Reads: ${x.label.toLowerCase()}`} checked={sources[x.id]} disabled={pending} onChange={(v) => run(() => setEngineSourceAction(x.id, v))} />
          ))}
          <Switch label={`Quiet hours, ${schedule.quietStart === schedule.quietEnd ? "21:00–07:00" : `${schedule.quietStart}–${schedule.quietEnd}`}`} checked={quietOn} disabled={pending} onChange={setQuiet} />
          <Switch label="Pause the engine" checked={paused} disabled={pending} onChange={(v) => run(() => pauseEngineAction(v ? "until_on" : "resume"))} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={() => run(() => firstRunSeenAction())} className="dna-btn dna-btn-secondary">
          Got it
        </button>
        <Link href="/settings#engine" className="dna-btn dna-btn-quiet">
          Open all settings
        </Link>
      </div>
    </section>
  );
}

/* ---------------- care ---------------- */

/**
 * Care, not workflow: shown with a post that suggests distress. Calm ivory on
 * graphite: not oxide (not an error), not the machine's blue (not a suggestion), no
 * urgency styling. Nothing about it leaves this machine.
 */
export function CareCard({ engineOn }: { engineOn: boolean }) {
  const { pending, run } = useServerAction();
  const [closed, setClosed] = useState(false);
  const titleId = useId();
  if (closed) {
    return (
      <p role="status" className="rounded-dna-card bg-dna-raised px-4 py-3 text-dna-sm text-dna-titanium ring-1 ring-dna-line-faint ring-inset">
        Understood. This post stays out of the engine’s work either way. Support is always listed under Settings → What the engine knows.
      </p>
    );
  }
  return (
    <section aria-labelledby={titleId} data-care-card className="rounded-dna-card bg-dna-raised p-5 shadow-[inset_0_0_0_1px_var(--color-dna-line-strong)] md:p-6">
      <h2 id={titleId} className="font-dna-serif text-dna-xl text-dna-ivory">
        It sounds like things are heavy right now
      </h2>
      <p className="mt-2 text-dna-sm leading-relaxed text-dna-titanium">
        You don’t have to sort this out alone. If you’d like to talk to someone now, these are free, confidential and open at any hour. The engine has set your work aside for now.
      </p>
      <CareResources />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {engineOn ? (
          <>
            <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("week"))} className="dna-btn dna-btn-secondary">
              Pause the engine for a week
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("until_on"))} className="dna-btn dna-btn-quiet">
              Pause until I turn it on
            </button>
          </>
        ) : (
          <p role="status" className="text-dna-sm text-dna-ivory">
            The engine is paused. Turn it back on any time in Settings → What the engine knows.
          </p>
        )}
        <button type="button" onClick={() => setClosed(true)} className="dna-btn dna-btn-quiet">
          This isn’t what I meant
        </button>
      </div>
      <p className="mt-4 text-dna-xs text-dna-titanium">This stays on this machine. The engine doesn’t use this post for suggestions and never shares it.</p>
    </section>
  );
}

export function CareResources() {
  return (
    <ul className="mt-4 flex flex-col gap-3 text-dna-sm">
      {CARE_RESOURCES.map((r) => (
        <li key={r.name} className="rounded-dna-control bg-dna-overlay p-3 ring-1 ring-dna-line-faint ring-inset">
          <p className="font-medium text-dna-ivory">{r.name}</p>
          <p className="text-dna-titanium">{r.how}</p>
          {r.more ? <p className="text-dna-titanium">{r.more}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/* ---------------- what the engine knows ---------------- */

export type InsightView = { id: string; statement: string; origin: string; confidence: Confidence };
export type FeedbackView = { id: string; text: string; when: string };
export type PolicyView = { id: string; description: string; enabled: boolean };

export type KnowsProps = {
  sources: SourcesView;
  paused: boolean;
  pausedUntilLabel: string | null;
  schedule: ScheduleView;
  nextCheckIn: string | null;
  usage: { tokens: number; limit: number; requestsThisMinute: number; rateLimit: number };
  insights: InsightView[];
  feedback: FeedbackView[];
  /** What it only suggests for now, because the last ones it made were taken back. */
  suggestsFirst: string[];
  policies: PolicyView[];
  agents: { id: string; name: string }[];
};

function PauseControls({ paused, pausedUntilLabel }: { paused: boolean; pausedUntilLabel: string | null }) {
  const { pending, run } = useServerAction();
  return (
    <div className="mt-3 border-t border-dna-line-strong pt-3">
      <p className="text-dna-sm font-medium text-dna-ivory">Pause all</p>
      <p className="text-dna-xs text-dna-titanium" role="status">
        {paused ? `Paused${pausedUntilLabel ? ` ${pausedUntilLabel}` : ""}: no check-ins, reactions or rule runs.` : "On: it checks in, reacts to new posts and runs your rules."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {paused ? (
          <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("resume"))} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
            Turn the engine back on
          </button>
        ) : (
          <>
            <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("day"))} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
              Pause for today
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("week"))} className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-xs">
              For a week
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => pauseEngineAction("until_on"))} className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-xs">
              Until I turn it on
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ScheduleForm({ schedule }: { schedule: ScheduleView }) {
  const [state, action, pending] = useActionState(saveEngineScheduleAction, idleState);
  const id = useId();
  const field = "mt-1 w-full rounded-dna-control bg-dna-base px-2.5 py-1.5 font-dna-mono text-dna-sm text-dna-ivory tabular-nums ring-1 ring-dna-line-strong ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory";
  const times = [0, 1, 2].map((i) => schedule.checkInTimes[i] ?? "");
  return (
    <form action={action} key={state.status === "idle" ? 0 : state.nonce} className="mt-3 flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {times.map((t, i) => (
          <label key={i} className="text-dna-xs text-dna-titanium">
            Check-in {i + 1}
            <input name={`time${i + 1}`} type="time" defaultValue={t} required className={field} />
          </label>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-dna-xs text-dna-titanium">
          Quiet from
          <input name="quietStart" type="time" defaultValue={schedule.quietStart} required className={field} />
        </label>
        <label className="text-dna-xs text-dna-titanium">
          Quiet until
          <input name="quietEnd" type="time" defaultValue={schedule.quietEnd} required className={field} />
        </label>
        <p className="col-span-2 text-dna-xs text-dna-titanium">The same time in both means no quiet hours.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label htmlFor={`${id}-f`} className="text-dna-xs text-dna-titanium">
          How often
          <select id={`${id}-f`} name="frequency" defaultValue={schedule.frequency} className={cn(field, "font-dna-sans")}>
            {FREQUENCIES.map((f) => (
              <option key={f} value={f}>
                {FREQUENCY_LABELS[f]}
              </option>
            ))}
          </select>
        </label>
        <label htmlFor={`${id}-m`} className="text-dna-xs text-dna-titanium">
          Cards per check-in
          <select id={`${id}-m`} name="maxCards" defaultValue={String(schedule.maxCards)} className={field}>
            <option value="1">1</option>
            <option value="2">2</option>
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-dna-sm text-dna-ivory">
        <input type="checkbox" name="reactions" defaultChecked={schedule.reactions} className="size-4 accent-[var(--color-dna-ivory)]" />
        React to a new post within a few minutes (at most once per post)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
          {pending ? "Saving…" : "Save schedule"}
        </button>
        {state.status !== "idle" ? (
          <p role={state.status === "error" ? "alert" : "status"} className={cn("text-dna-xs", state.status === "error" ? "font-medium text-dna-oxide" : "text-dna-titanium")}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function RuleForm({ agents }: { agents: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createPolicyAction, idleState);
  const field = "mt-1 w-full rounded-dna-control bg-dna-base px-2.5 py-1.5 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory";
  if (agents.length === 0) return <p className="mt-3 text-dna-xs text-dna-titanium">Create an agent first; then a rule can run its ready tasks each day.</p>;
  return (
    <form action={action} key={state.status === "idle" ? 0 : state.nonce} className="mt-3 grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
      <label className="text-dna-xs text-dna-titanium">
        Run this agent’s ready tasks
        <select name="agentId" required defaultValue="" className={field}>
          <option value="" disabled>
            Choose an agent
          </option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-dna-xs text-dna-titanium">
        Every day at
        <input name="time" type="time" defaultValue="09:00" required className={cn(field, "font-dna-mono tabular-nums")} />
      </label>
      <div className="col-span-2 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
          Add rule
        </button>
        {state.status !== "idle" ? (
          <p role={state.status === "error" ? "alert" : "status"} className={cn("text-dna-xs", state.status === "error" ? "font-medium text-dna-oxide" : "text-dna-titanium")}>
            {state.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

function InsightRow({ insight }: { insight: InsightView }) {
  const { pending, run } = useServerAction();
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        {editing ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const statement = input.current?.value.trim() ?? "";
              if (statement) run(() => editInsightAction(insight.id, statement), () => setEditing(false));
            }}
            className="flex gap-2"
          >
            <input
              ref={input}
              aria-label="Edit what the engine knows"
              defaultValue={insight.statement}
              maxLength={300}
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Escape") setEditing(false);
              }}
              className="w-full rounded-dna-control bg-dna-base px-2.5 py-1.5 text-dna-sm text-dna-ivory ring-1 ring-dna-line-strong ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-dna-ivory"
            />
            <button type="submit" disabled={pending} className="dna-btn dna-btn-secondary px-2.5 py-1 text-dna-xs">
              Save
            </button>
          </form>
        ) : (
          <p className="text-dna-sm text-dna-ivory">{insight.statement}</p>
        )}
        <p className="mt-1 text-dna-xs text-dna-titanium">{insight.origin}</p>
        <div className="mt-1.5">
          <ConfidenceGauge level={insight.confidence} />
        </div>
      </div>
      {!editing ? (
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={() => setEditing(true)} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs" aria-label={`Edit: ${insight.statement}`}>
            <Icon name="edit" className="size-3.5" />
            Edit
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => deleteInsightAction(insight.id))} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs" aria-label={`Delete: ${insight.statement}`}>
            <Icon name="trash" className="size-3.5" />
            Delete
          </button>
        </div>
      ) : null}
    </li>
  );
}

export function EngineKnows(props: KnowsProps) {
  const { pending, run } = useServerAction();
  const confirm = useRef<HTMLDialogElement>(null);
  const confirmTitle = useId();
  const count = props.insights.length + props.feedback.length;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <section aria-labelledby="sources-title" className="dna-surface-raised rounded-dna-card p-5">
        <h3 id="sources-title" className="text-dna-md font-semibold text-dna-ivory">
          What the engine may read
        </h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">On by default, read only on this machine. Switch off anything you’d rather it didn’t read.</p>
        <div className="mt-2 divide-y divide-dna-line-faint">
          {SOURCE_TEXT.map((s) => (
            <Switch key={s.id} label={s.label} detail={s.detail} checked={props.sources[s.id]} disabled={pending} onChange={(v) => run(() => setEngineSourceAction(s.id, v))} />
          ))}
        </div>
        <PauseControls paused={props.paused} pausedUntilLabel={props.pausedUntilLabel} />
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dna-line-faint pt-3 text-dna-xs">
          <div>
            <dt className="text-dna-titanium">Next check-in</dt>
            <dd className="font-dna-mono text-dna-ivory tabular-nums">{props.nextCheckIn ?? "None today"}</dd>
          </div>
          <div>
            <dt className="text-dna-titanium">Engine budget today</dt>
            <dd className="font-dna-mono text-dna-ivory tabular-nums">
              {props.usage.tokens.toLocaleString("en-US")} / {props.usage.limit.toLocaleString("en-US")}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-dna-titanium">Its share of the request limit</dt>
            <dd className="font-dna-mono text-dna-ivory tabular-nums">
              {props.usage.requestsThisMinute} of {props.usage.rateLimit} per minute
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="known-title" className="dna-surface-raised rounded-dna-card p-5 lg:col-start-2 lg:row-span-3 lg:row-start-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="known-title" className="text-dna-md font-semibold text-dna-ivory">
            What the engine has learned
          </h3>
          <span className="font-dna-mono text-dna-xs text-dna-titanium tabular-nums">{props.insights.length} items</span>
        </div>
        <p className="mt-1 text-dna-xs text-dna-titanium">Each one says where it came from. Edit anything that is wrong; delete anything you’d rather it forgot.</p>
        {props.insights.length === 0 ? (
          <p className="mt-6 font-dna-serif text-dna-lg text-dna-ivory">The engine knows nothing about you yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-dna-line-faint">
            {props.insights.map((insight) => (
              <InsightRow key={insight.id} insight={insight} />
            ))}
          </ul>
        )}
        <h4 className="mt-6 text-dna-sm font-semibold text-dna-ivory">What worked and what didn’t</h4>
        {props.suggestsFirst.length ? (
          <p role="status" className="mt-2 text-dna-sm text-dna-ivory">
            You took back the last three {props.suggestsFirst.join(" and ")} it made, so for now it suggests them first. Say yes to one, or finish one, and it will create them on its own again.
          </p>
        ) : null}
        {props.feedback.length === 0 ? (
          <p className="mt-2 text-dna-xs text-dna-titanium">None yet. Your answers to its cards, what you undo and what you finish are kept here so it learns.</p>
        ) : (
          <ul className="mt-2 divide-y divide-dna-line-faint">
            {props.feedback.map((f) => (
              <li key={f.id} className="flex items-start gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-dna-sm text-dna-ivory">{f.text}</span>
                  <span className="text-dna-xs text-dna-titanium">{f.when}</span>
                </span>
                <button type="button" disabled={pending} onClick={() => run(() => deleteFeedbackAction(f.id))} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs" aria-label={`Delete feedback: ${f.text}`}>
                  <Icon name="trash" className="size-3.5" />
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 border-t border-dna-line-faint pt-4">
          <button type="button" disabled={pending || count === 0} onClick={() => confirm.current?.showModal()} className="dna-btn dna-btn-secondary px-3 py-1.5 text-dna-xs">
            Delete everything the engine knows
          </button>
          <p className="mt-1.5 text-dna-xs text-dna-titanium">Clears what it learned and your feedback. Your posts stay.</p>
        </div>
        <dialog ref={confirm} aria-labelledby={confirmTitle} className="dna-surface-overlay m-auto w-[min(26rem,calc(100vw-2rem))] rounded-dna-overlay p-6 text-dna-ivory backdrop:bg-black/55">
          <h2 id={confirmTitle} className="text-dna-md font-semibold">
            Delete everything the engine knows?
          </h2>
          <p className="mt-2 text-dna-sm text-dna-titanium">
            {count} {count === 1 ? "item" : "items"} will be removed from this machine. This can’t be undone. Your posts, tasks and rules stay.
          </p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => confirm.current?.close()} className="dna-btn dna-btn-secondary">
              Keep it
            </button>
            <button type="button" disabled={pending} onClick={() => run(() => forgetEverythingAction(), () => confirm.current?.close())} className="dna-btn dna-btn-primary">
              Delete everything
            </button>
          </div>
        </dialog>
      </section>

      <section aria-labelledby="schedule-title" className="dna-surface-raised rounded-dna-card p-5 lg:col-start-1">
        <h3 id="schedule-title" className="text-dna-md font-semibold text-dna-ivory">
          When it checks in
        </h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">Only while the app is open. Nothing during quiet hours. A missed check-in is not made up later, except the latest one, once.</p>
        <ScheduleForm schedule={props.schedule} />
      </section>

      <section aria-labelledby="policies-title" className="dna-surface-raised rounded-dna-card p-5 lg:col-start-1">
        <h3 id="policies-title" className="text-dna-md font-semibold text-dna-ivory">
          Your rules
        </h3>
        <p className="mt-1 text-dna-xs text-dna-titanium">What you’ve pre-approved: set once, then automatic. Each run shows in the feed and in Activity.</p>
        {props.policies.length === 0 ? (
          <p className="mt-3 text-dna-sm text-dna-titanium">No rules yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-dna-line-faint">
            {props.policies.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <Switch label={p.description} detail="At most once a day; never with a cloud AI without asking" checked={p.enabled} disabled={pending} onChange={(v) => run(() => setPolicyEnabledAction(p.id, v))} />
                </div>
                <button type="button" disabled={pending} onClick={() => run(() => deletePolicyAction(p.id))} className="dna-btn dna-btn-quiet px-2.5 py-1 text-dna-xs" aria-label={`Remove rule: ${p.description}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <RuleForm agents={props.agents} />
        <p className="mt-3 text-dna-xs text-dna-titanium">Publishing, messaging people, sharing off this machine, cloud AI, spending and deleting can’t become rules: they always ask.</p>
      </section>
    </div>
  );
}
