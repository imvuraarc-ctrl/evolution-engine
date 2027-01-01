import "server-only";
import { io } from "next/cache";
import { PRIVATE_KINDS } from "@/lib/domain/feed";
import {
  dueCheckInSlot,
  isTime,
  localDate,
  mayReact,
  minutesOf,
  engineReplySchema,
  parseEngineReply,
  type EngineTexts,
  PAUSED_INDEFINITELY,
  reactionSlot,
  REACTION_DELAY_MS,
  sentencesOf,
  UNDO_WINDOW_MS,
  FREQUENCIES,
  type EngineSettings,
  type Frequency,
  type KnownSources,
  type ParsedCard,
  type SourceRef,
} from "@/lib/domain/engine";
import { engineDataSection, engineSystemPrompt, READING_RULES, readingDataSection, writingSystemPrompt, type EngineSnapshot } from "@/lib/domain/engine-prompt";
import { decideReply, parseReading, readingSchema, replyFromWriting, writingSchema } from "@/lib/domain/engine-steps";
import { FINISHED_DAYS, learningLines, sameStep, suggestsFirst, UNWANTED_DAYS, type CreationOutcome, type Lesson } from "@/lib/domain/engine-learning";
import { AIProviderError, getActiveProvider, type AIProvider } from "../ai";
import { getDb, transaction } from "../db/connection";
import * as tasksRepo from "../repositories/agent-tasks";
import * as engineRepo from "../repositories/engine";
import { listObjectives } from "../repositories/objectives";
import * as postsRepo from "../repositories/posts";
import { listProjects } from "../repositories/projects";
import { authorize, engineUsageToday } from "../security/permissions";
import { engineContext, type WorkspaceContext } from "../workspace-context";
import { createTask } from "./agent-tasks";
import { createObjective, deleteObjective } from "./objectives";
import { nowIso } from "./result";

/**
 * The engine's voice (docs/social/feed.md §C). It acts as its own actor,
 * "engine", with its own share of the limits:
 *
 *   tier 1, autonomous: read the owner's switched-on sources, write cards,
 *     create tasks and objectives inside the workspace (with Undo, 7 days);
 *   tier 2, policy: what the owner's own rules allow (server/services/engine-policies.ts);
 *   tier 3, protected: never done here. Sending data to a cloud provider
 *     creates an approval request; the work runs only when the owner approves
 *     that specific request.
 *
 * Model output is untrusted: parseEngineReply keeps only allowlisted,
 * sourced cards, so no post can make the engine publish, message, share,
 * delete, spend or ask for any of it.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const NEVER_PREFIX = "never:";

function dayAgo(now: Date, days = 7): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

// ------------------------------------------------------------------ state

export type EngineState = engineRepo.EngineConsent & {
  usage: { tokens: number; limit: number; requestsThisMinute: number; rateLimit: number };
  provider: { id: string; label: string; model: string; local: boolean } | null;
  lastRun: engineRepo.EngineRunRow | null;
};

export async function getEngineState(ctx: WorkspaceContext): Promise<EngineState> {
  await io();
  return readEngineState(ctx.workspaceId);
}

export function readEngineState(workspaceId: string): EngineState {
  const db = getDb();
  const now = nowIso();
  const consent = engineRepo.getConsent(db, workspaceId, now);
  const provider = getActiveProvider();
  return {
    ...consent,
    usage: engineUsageToday(engineContext(workspaceId)),
    provider: provider ? { id: provider.id, label: provider.label, model: provider.model, local: provider.id === "local" } : null,
    lastRun: engineRepo.latestRuns(db, workspaceId, 1)[0] ?? null,
  };
}

// ------------------------------------------------------------------ what it learned

type SourcedLesson = Lesson & { sources: SourceRef[]; kind: string | null };

/**
 * Everything the engine learns from, read from what happened: the owner's answers to its cards, what they
 * took back, and which of its tasks and objectives got finished. Items the owner deleted are left out.
 */
function readLessons(workspaceId: string, now: Date): { lessons: SourcedLesson[]; outcomes: Map<string, CreationOutcome[]> } {
  const db = getDb();
  const lessons: SourcedLesson[] = engineRepo.recentFeedback(db, workspaceId, 40).map((f) => ({
    id: f.id,
    verdict: f.verdict === "done" ? "helped" : f.verdict,
    reason: f.reason,
    text: f.body,
    title: f.title,
    at: f.createdAt,
    sources: f.sources,
    kind: null,
  }));
  const tasks = new Map(tasksRepo.listTasks(db, workspaceId).map((t) => [t.id, t]));
  const objectives = new Map(listObjectives(db, workspaceId).map((o) => [o.id, o]));
  const outcomes = new Map<string, CreationOutcome[]>();
  for (const a of engineRepo.listActionsSince(db, workspaceId, dayAgo(now, UNWANTED_DAYS), 200)) {
    if (a.tier !== "autonomous" || !a.undo || a.undo.forgotten) continue;
    const made = a.undo.type === "delete_task" ? tasks.get(a.undo.taskId) : objectives.get(a.undo.objectiveId);
    const finishedAt = made?.status === "completed" ? (made.completedAt ?? made.updatedAt) : null;
    const base = { id: a.id, reason: null, text: a.undo.item.title, title: a.undo.item.title, sources: a.sources, kind: a.kind };
    if (a.undoneAt) lessons.push({ ...base, verdict: "undone", at: a.undoneAt });
    else if (finishedAt) lessons.push({ ...base, verdict: "finished", at: finishedAt });
    const outcome = a.undoneAt ? { good: false, at: a.undoneAt } : finishedAt ? { good: true, at: finishedAt } : a.undo.chosen ? { good: true, at: a.createdAt } : null;
    if (outcome) outcomes.set(a.kind, [...(outcomes.get(a.kind) ?? []), outcome]);
  }
  return { lessons: lessons.sort((x, y) => y.at.localeCompare(x.at)), outcomes };
}

/** Steps not to offer again now: already open or suggested, finished in the last days, taken back or not helpful. */
function settledSteps(workspaceId: string, now: Date, readsTasks: boolean): string[] {
  const db = getDb();
  const finishedSince = dayAgo(now, FINISHED_DAYS);
  const unwantedSince = dayAgo(now, UNWANTED_DAYS);
  const steps = readLessons(workspaceId, now)
    .lessons.filter((l) => l.at >= unwantedSince && (l.verdict === "undone" || (l.verdict === "not_helpful" && l.reason !== "timing")))
    .map((l) => l.title);
  for (const s of engineRepo.listVisibleSuggestions(db, workspaceId, dayAgo(now), now.toISOString())) steps.push(s.actionPayload && "title" in s.actionPayload ? s.actionPayload.title : null);
  if (readsTasks) {
    for (const item of [...tasksRepo.listTasks(db, workspaceId), ...listObjectives(db, workspaceId)]) {
      if (item.status === "cancelled") continue;
      if (item.status !== "completed" || (item.completedAt ?? item.updatedAt) >= finishedSince) steps.push(item.title);
    }
  }
  return steps.filter((t): t is string => t !== null);
}

// ------------------------------------------------------------------ the snapshot

type Built = { snapshot: EngineSnapshot; known: KnownSources; postIds: string[] };

/** What the engine may read: the owner's switched-on sources, minus "Never analyse", care posts and, for a cloud provider, thoughts and diary. */
function buildSnapshot(workspaceId: string, now: Date, focusPostId: string | null, consent: engineRepo.EngineConsent, cloud: boolean, maxCards: number): Built {
  const db = getDb();
  const readable = (p: postsRepo.Post) =>
    p.analysable &&
    !p.careFlag &&
    !p.deletedAt &&
    (PRIVATE_KINDS.includes(p.kind) ? consent.sources.thoughtsDiary && !cloud : consent.sources.posts);

  const allPosts = postsRepo.listPostsSince(db, workspaceId, dayAgo(now, 7), 30).filter(readable);
  const focus = focusPostId ? allPosts.find((p) => p.id === focusPostId) ?? null : null;
  const when = (iso: string) => localDate(new Date(iso));
  const toSnap = (p: postsRepo.Post) => ({ id: p.id, kind: p.kind, body: p.body || `(${p.media.length} file${p.media.length === 1 ? "" : "s"}, no caption)`, project: p.projectName, when: when(p.createdAt) });

  // A lesson drawn from a post the engine may not read (any more) is not used either.
  const mayUse = (sources: SourceRef[]) =>
    sources.every((s) => {
      if (s.kind !== "post") return true;
      const post = postsRepo.findPost(db, workspaceId, s.id);
      return post !== null && readable(post);
    });
  const engineMadeFromHidden = new Set(
    engineRepo
      .listActionsSince(db, workspaceId, "0000", 500)
      // For a cloud provider, all of them: the model named the source, and a private post may be behind it.
      .filter((a) => a.undo && (cloud || !mayUse(a.sources)))
      .map((a) => (a.undo!.type === "delete_task" ? a.undo!.taskId : a.undo!.objectiveId)),
  );

  const projects = consent.sources.tasksObjectives ? listProjects(db, workspaceId).filter((p) => p.status !== "archived") : [];
  const objectives = consent.sources.tasksObjectives
    ? listObjectives(db, workspaceId)
        .filter((o) => o.status !== "completed" && !engineMadeFromHidden.has(o.id))
        .slice(0, 25)
    : [];
  const tasks = consent.sources.tasksObjectives
    ? tasksRepo
        .listTasks(db, workspaceId)
        .filter((t) => t.status !== "completed" && t.status !== "cancelled" && !engineMadeFromHidden.has(t.id))
        .slice(0, 25)
    : [];
  const runs = consent.sources.runs
    ? tasksRepo.listTasks(db, workspaceId).filter((t) => t.attempts > 0 && !engineMadeFromHidden.has(t.id) && (t.status === "completed" || t.status === "failed")).slice(0, 8)
    : [];

  // What it learned may come from a thought or diary entry, and only the model's word says otherwise: a cloud provider gets none of it.
  const insights = cloud ? [] : engineRepo
    .listInsights(db, workspaceId)
    .filter((i) => !i.sourceKind.startsWith(NEVER_PREFIX))
    .slice(0, 12)
    .map((i) => i.statement);
  const never = engineRepo
    .listInsights(db, workspaceId)
    .filter((i) => i.sourceKind.startsWith(NEVER_PREFIX))
    .map((i) => i.statement);
  const usable = cloud ? [] : readLessons(workspaceId, now).lessons.filter((l) => mayUse(l.sources));
  const { worked, unwanted } = learningLines(usable);
  const finishedSince = dayAgo(now, 14);
  const finished = !consent.sources.tasksObjectives
    ? []
    : [...listObjectives(db, workspaceId), ...tasksRepo.listTasks(db, workspaceId, { standaloneOnly: true })]
        .filter((x) => x.status === "completed" && (x.completedAt ?? x.updatedAt) >= finishedSince)
        .sort((x, y) => (y.completedAt ?? y.updatedAt).localeCompare(x.completedAt ?? x.updatedAt))
        // Finished tasks that came from a post the engine may not read stay out of the prompt too.
        .filter((x) => !engineMadeFromHidden.has(x.id))
        .slice(0, 6)
        .map((x) => x.title);

  const snapshot: EngineSnapshot = {
    now: `${localDate(now)} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    focus: focus ? toSnap(focus) : null,
    posts: allPosts.filter((p) => p.id !== focus?.id).slice(0, 12).map(toSnap),
    objectives: objectives.map((o) => {
      const project = projects.find((p) => p.id === o.projectId);
      return { id: o.id, title: o.title, status: o.status, deadline: o.deadline, project: project?.name ?? "", projectId: o.projectId };
    }),
    tasks: tasks.map((t) => ({ id: t.id, title: t.title, status: t.status })),
    projects: projects.map((p) => ({ id: p.id, name: p.name })),
    runs: runs.map((t) => ({ id: t.id, title: t.title, status: t.status, when: when(t.updatedAt) })),
    insights: [...insights, ...never],
    worked,
    unwanted,
    finished,
    maxCards,
  };
  const known: KnownSources = {
    post: new Set(allPosts.map((p) => p.id)),
    objective: new Set(objectives.map((o) => o.id)),
    task: new Set([...tasks, ...runs].map((t) => t.id)),
    project: new Set(projects.map((p) => p.id)),
    run: new Set(),
    insight: new Set(),
  };
  return { snapshot, known, postIds: allPosts.map((p) => p.id) };
}

// ------------------------------------------------------------------ one run

export type EngineRunOutcome =
  | { status: "ran"; runId: string; cards: number; actions: number; dropped: string[] }
  | { status: "skipped"; reason: string; runId: string | null }
  | { status: "waiting_for_approval"; approvalId: string; runId: string | null }
  | { status: "failed"; reason: string; runId: string };

type RunOptions = { trigger: engineRepo.EngineRunTrigger; slot: string; focusPostId: string | null; cloudApproved?: boolean; now?: Date };

/**
 * One check-in, reaction or manual run. The slot is claimed first: the same
 * slot can never run twice, even across restarts or simultaneous ticks.
 */
export async function runEngine(workspaceId: string, options: RunOptions): Promise<EngineRunOutcome> {
  const ctx = engineContext(workspaceId);
  const db = getDb();
  const now = options.now ?? new Date();
  const consent = engineRepo.getConsent(db, workspaceId, now.toISOString());
  const provider = getActiveProvider();

  const runId = engineRepo.claimRun(
    db,
    workspaceId,
    { trigger: options.trigger, slot: options.slot, postId: options.focusPostId, provider: provider?.id ?? null, model: provider?.model ?? null },
    nowIso(),
  );
  if (!runId) return { status: "skipped", reason: "This check-in already ran.", runId: null };
  const skip = (reason: string): EngineRunOutcome => {
    engineRepo.finishRun(db, runId, { status: "skipped", errorMessage: reason }, nowIso());
    return { status: "skipped", reason, runId };
  };

  if (consent.paused && options.trigger !== "manual") return skip("The engine is paused.");
  if (!provider) return skip("No AI provider is set up.");

  const cloud = provider.id !== "local";
  if (cloud && !options.cloudApproved) {
    // Protected tier: sending anything to a cloud provider needs the owner's yes, every time.
    const key = `engine_run:${options.slot}`;
    if (engineRepo.hasPendingApproval(db, workspaceId, "ai.cloud", key)) return skip("Waiting for your approval to use the cloud provider.");
    const approvalId = engineRepo.insertApproval(
      db,
      workspaceId,
      {
        actionId: "ai.cloud",
        payload: { key, kind: "engine_run", trigger: options.trigger, focusPostId: options.focusPostId, provider: provider.id },
        summary: `Send your tasks, objectives and non-private posts to ${provider.label} for one ${options.trigger === "reaction" ? "reaction" : "check-in"}.`,
        leavesMachine: true,
        reason: `Your AI provider is ${provider.label}, which runs outside this machine. Thoughts and diary entries are never sent.`,
        sources: options.focusPostId ? [{ kind: "post", id: options.focusPostId }] : [],
      },
      nowIso(),
    );
    engineRepo.finishRun(db, runId, { status: "skipped", errorMessage: "Waiting for your approval to use the cloud provider." }, nowIso());
    return { status: "waiting_for_approval", approvalId, runId };
  }

  const decision = authorize(ctx, "engine.analyse", { engineRunId: runId });
  if (!decision.allowed) return skip(decision.reason);

  const maxCards = Math.min(2, Math.max(1, consent.maxCards));
  const { snapshot, known } = buildSnapshot(workspaceId, now, options.focusPostId, consent, cloud, maxCards);
  // What the reply is checked against: methods come only from the cited post, insights only from the data.
  const postTexts = new Map([snapshot.focus, ...snapshot.posts].filter((p) => p !== null).map((p) => [p.id, p.body]));
  const texts: EngineTexts = {
    focusPostId: snapshot.focus?.id ?? null,
    posts: postTexts,
    all: [...postTexts.values(), ...snapshot.objectives.map((o) => o.title), ...snapshot.tasks.map((t) => t.title), ...snapshot.projects.map((p) => p.name)].join("\n"),
  };
  const sourceIds = [...new Set(Object.values(known).flatMap((ids) => [...ids]))];
  if (options.focusPostId && !snapshot.focus) return skip("That post isn't for the engine to read.");
  const dataBudget = Math.max(2_000, Math.min(18_000, Math.floor((provider.contextWindow - 2_000) * 3.5)));

  try {
    if (snapshot.focus) return await reactToPost(ctx, runId, provider, { ...snapshot, focus: snapshot.focus }, known, texts, dataBudget, now, consent);
    const system = engineSystemPrompt(maxCards);
    const request = {
      system,
      messages: [{ role: "user" as const, content: `${engineDataSection(snapshot, dataBudget)}\n\nReply with the JSON only.` }],
      maxOutputTokens: 700,
      // Structured outputs: the local runtime keeps the reply to the engine's structure (cloud adapters ignore it).
      responseFormat: { name: "engine_reply", schema: engineReplySchema(maxCards, sourceIds) },
    };
    let result = await provider.generate(request);
    let parsed = parseEngineReply(result.text, known, maxCards, texts);
    let inputTokens = result.usage.inputTokens ?? 0;
    let outputTokens = result.usage.outputTokens ?? 0;
    // One retry for a reply that broke the JSON or the reply structure; otherwise no card. This run's
    // first request now counts too (no engineRunId), so the retry stays inside the engine's 2 a minute.
    if (!parsed.ok && authorize(ctx, "engine.analyse").allowed) {
      result = await provider.generate(request);
      parsed = parseEngineReply(result.text, known, maxCards, texts);
      inputTokens += result.usage.inputTokens ?? 0;
      outputTokens += result.usage.outputTokens ?? 0;
    }
    if (!parsed.ok) {
      // Never silent: Today's last-look line says there was no usable reply.
      engineRepo.finishRun(db, runId, { status: "failed", output: result.text, errorCode: "invalid_output", errorMessage: parsed.reason, inputTokens, outputTokens }, nowIso());
      return { status: "failed", reason: parsed.reason, runId };
    }
    const applied = applyReply(ctx, runId, parsed.cards, parsed.insights, settledSteps(workspaceId, now, consent.sources.tasksObjectives));
    parsed.dropped.push(...applied.dropped);
    engineRepo.finishRun(db, runId, { status: "succeeded", output: result.text, inputTokens, outputTokens }, nowIso());
    return { status: "ran", runId, cards: applied.cards, actions: applied.actions, dropped: parsed.dropped };
  } catch (error) {
    const message = error instanceof AIProviderError ? error.message : "Something went wrong while the engine was thinking.";
    engineRepo.finishRun(db, runId, { status: "failed", errorCode: error instanceof AIProviderError ? error.code : "unexpected", errorMessage: message }, nowIso());
    return { status: "failed", reason: message, runId };
  }
}

/**
 * A reaction to one new post, in three steps (lib/domain/engine-steps.ts): the model reads, code decides,
 * the model writes. Two short requests, which is the engine's whole share of a minute, so there is no retry.
 */
async function reactToPost(
  ctx: WorkspaceContext,
  runId: string,
  provider: AIProvider,
  snapshot: EngineSnapshot & { focus: NonNullable<EngineSnapshot["focus"]> },
  known: KnownSources,
  texts: EngineTexts,
  dataBudget: number,
  now: Date,
  consent: engineRepo.EngineConsent,
): Promise<EngineRunOutcome> {
  const db = getDb();
  const post = snapshot.focus;
  const usage = { inputTokens: 0, outputTokens: 0 };
  const ask = async (system: string, data: string, name: string, schema: Record<string, unknown>, maxOutputTokens: number) => {
    const result = await provider.generate({
      system,
      messages: [{ role: "user" as const, content: `${data}\n\nReply with the JSON only.` }],
      maxOutputTokens,
      responseFormat: { name, schema },
    });
    usage.inputTokens += result.usage.inputTokens ?? 0;
    usage.outputTokens += result.usage.outputTokens ?? 0;
    return result.text;
  };
  const fail = (reason: string, output: string, errorCode: string): EngineRunOutcome => {
    engineRepo.finishRun(db, runId, { status: "failed", output, errorCode, errorMessage: reason, ...usage }, nowIso());
    return { status: "failed", reason, runId };
  };

  try {
    // 1. Read. A post with no words (a photo without a caption) has nothing to read.
    const count = sentencesOf(post.body).length;
    const read = count === 0 ? "" : await ask(READING_RULES, readingDataSection(snapshot, dataBudget), "engine_reading", readingSchema(count), 200);
    const reading = parseReading(read, count);
    if (count > 0 && !reading) return fail("The engine could not read the post sentence by sentence.", read, "invalid_output");

    // 2. Decide.
    const plan = reading ? decideReply(post, reading) : { speak: false as const, why: "no words to read" };
    if (!plan.speak) {
      engineRepo.finishRun(db, runId, { status: "succeeded", output: JSON.stringify({ reading, quiet: plan.why }), ...usage }, nowIso());
      return { status: "ran", runId, cards: 0, actions: 0, dropped: [`stayed quiet: ${plan.why}`] };
    }

    // 3. Write. The older posts stay out: the reply is about this one. The engine may have been
    // paused, or its limits used up, while the model was reading.
    if (!consent.paused && engineRepo.getConsent(db, ctx.workspaceId, nowIso()).paused) return fail("The engine was paused before it finished.", read, "paused");
    const again = authorize(ctx, "engine.analyse", { engineRunId: runId });
    if (!again.allowed) return fail(again.reason, read, "limit");
    const written = await ask(writingSystemPrompt(plan.mode, plan.target), engineDataSection({ ...snapshot, posts: [], runs: [] }, dataBudget), "engine_writing", writingSchema(plan.mode), 400);
    const output = JSON.stringify({ reading, plan, written });
    const reply = replyFromWriting(written, plan, post);
    const parsed = reply ? parseEngineReply(reply, known, 1, texts) : null;
    if (!parsed?.ok) return fail("The reply was not usable.", output, "invalid_output");
    const applied = applyReply(ctx, runId, parsed.cards, parsed.insights, settledSteps(ctx.workspaceId, now, consent.sources.tasksObjectives));
    engineRepo.finishRun(db, runId, { status: "succeeded", output, ...usage }, nowIso());
    return { status: "ran", runId, cards: applied.cards, actions: applied.actions, dropped: [...parsed.dropped, ...applied.dropped] };
  } catch (error) {
    // The first request's tokens still count when the second one fails.
    return error instanceof AIProviderError ? fail(error.message, "", error.code) : fail("Something went wrong while the engine was thinking.", "", "unexpected");
  }
}

function neverRules(workspaceId: string): Set<string> {
  return new Set(
    engineRepo
      .listInsights(getDb(), workspaceId)
      .filter((i) => i.sourceKind.startsWith(NEVER_PREFIX))
      .map((i) => i.sourceKind.slice(NEVER_PREFIX.length)),
  );
}

/** Turns parsed cards into actions (tier 1) or suggestions, and stores new insights. */
function applyReply(ctx: WorkspaceContext, runId: string, cards: ParsedCard[], insights: { statement: string; sourceKind: string; confidence: "tentative" | "fairly" | "sure" }[], settled: string[]) {
  const db = getDb();
  const never = neverRules(ctx.workspaceId);
  const { outcomes } = readLessons(ctx.workspaceId, new Date());
  const dropped: string[] = [];
  const appliedCreates = new Set<string>();
  let actions = 0;
  let shown = 0;
  for (const card of cards) {
    const title = card.action?.title;
    if (title && settled.some((step) => sameStep(step, title))) {
      dropped.push(`a step that is already open, finished or not wanted (“${title}”)`);
      continue;
    }
    if (card.action && card.mode === "act" && !never.has(card.action.kind) && !suggestsFirst(outcomes.get(card.action.kind) ?? [])) {
      const createKey = `${card.action.kind}:${card.action.title}:${card.action.description}:${card.action.projectId ?? ""}`;
      if (appliedCreates.has(createKey)) continue;
      const done = performCreate(ctx, card.action, { reason: card.body, sources: card.sources, runId, tier: "autonomous", policyId: null, method: card.method });
      if (done.ok) {
        appliedCreates.add(createKey);
        actions++;
        continue;
      }
    }
    engineRepo.insertSuggestion(
      db,
      ctx.workspaceId,
      {
        runId,
        body: card.body,
        actionKind: card.action ? (card.action.kind === "create_task" ? "task" : "objective") : "none",
        actionPayload: card.action
          ? { title: card.action.title, description: card.action.description, projectId: card.action.projectId, ...(card.method ? { method: card.method } : {}) }
          : card.method
            ? { method: card.method }
            : null,
        confidence: card.confidence,
        sources: card.sources,
      },
      nowIso(),
    );
    shown++;
  }
  const existing = new Set(engineRepo.listInsights(db, ctx.workspaceId).map((i) => i.statement.toLowerCase()));
  for (const insight of insights) {
    if (existing.has(insight.statement.toLowerCase())) continue;
    engineRepo.insertInsight(db, ctx.workspaceId, { ...insight, origin: "inferred" }, nowIso());
  }
  return { cards: shown, actions, dropped };
}

type CreateItem = { kind: "create_task" | "create_objective"; title: string; description: string; projectId: string | null };

/** Creates a task or objective inside the workspace as the engine, and logs it with Undo. */
function performCreate(
  ctx: WorkspaceContext,
  item: CreateItem,
  meta: { reason: string; sources: SourceRef[]; runId: string | null; tier: "autonomous" | "policy"; policyId: string | null; method?: string | null; chosen?: boolean },
): { ok: true; actionId: string } | { ok: false; reason: string } {
  const decision = authorize(ctx, "engine.create");
  if (!decision.allowed) return { ok: false, reason: decision.reason };
  let undo: engineRepo.UndoPlan;
  let summary: string;
  if (item.kind === "create_task") {
    const created = createTask(ctx, { title: item.title, description: item.description, agentId: null, projectId: item.projectId, objectiveId: null, priority: "medium" });
    if (!created.ok) return { ok: false, reason: "The task could not be created." };
    undo = { type: "delete_task", taskId: created.value.id, item };
    summary = `I created a task: “${item.title}”.`;
  } else {
    if (!item.projectId) return { ok: false, reason: "An objective needs a project." };
    const created = createObjective(ctx, { projectId: item.projectId, title: item.title, description: item.description, status: "not_started", priority: "medium", deadline: null });
    if (!created.ok) return { ok: false, reason: "The objective could not be created." };
    undo = { type: "delete_objective", objectiveId: created.value.id, item };
    summary = `I created an objective: “${item.title}”.`;
  }
  const actionId = engineRepo.insertAction(
    getDb(),
    ctx.workspaceId,
    { tier: meta.tier, policyId: meta.policyId, kind: item.kind, summary, reason: meta.reason, sources: meta.sources, undo: { ...undo, ...(meta.method ? { method: meta.method } : {}), ...(meta.chosen ? { chosen: true } : {}) }, runId: meta.runId },
    nowIso(),
  );
  return { ok: true, actionId };
}

// ------------------------------------------------------------------ the owner's answers to cards

export type CardResult = { ok: true; message: string } | { ok: false; message: string };

function ownerOnly(ctx: WorkspaceContext): CardResult | null {
  return ctx.actor.type === "user" ? null : { ok: false, message: "Only you can answer the engine's cards." };
}

/** "Do it": carries out a suggestion inside the workspace, as an action card with Undo. */
export function doSuggestion(ctx: WorkspaceContext, suggestionId: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const suggestion = engineRepo.findSuggestion(db, ctx.workspaceId, suggestionId);
  if (!suggestion || (suggestion.status !== "shown" && suggestion.status !== "snoozed")) return { ok: false, message: "This card has already been answered." };
  const payload = suggestion.actionPayload && "title" in suggestion.actionPayload ? suggestion.actionPayload : null;
  if (payload && (suggestion.actionKind === "task" || suggestion.actionKind === "objective")) {
    const { method, ...action } = payload;
    const done = performCreate(
      engineContext(ctx.workspaceId),
      { kind: suggestion.actionKind === "task" ? "create_task" : "create_objective", ...action },
      { reason: `You chose “Do it” on: ${suggestion.body}`, sources: suggestion.sources, runId: suggestion.runId, tier: "autonomous", policyId: null, method, chosen: true },
    );
    if (!done.ok) return { ok: false, message: done.reason };
  }
  engineRepo.setSuggestionStatus(db, ctx.workspaceId, suggestionId, "done");
  engineRepo.insertFeedback(db, suggestionId, "done", null, nowIso());
  return { ok: true, message: payload ? "Done inside your workspace, with Undo." : "Noted as done." };
}

/** The end of the next quiet hours: when a "Not now" card comes back. */
function nextMorning(now: Date, quietEnd: string): string {
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, minutesOf(isTime(quietEnd) ? quietEnd : "07:00"));
  return t.toISOString();
}

export function snoozeSuggestion(ctx: WorkspaceContext, suggestionId: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const consent = engineRepo.getConsent(db, ctx.workspaceId, nowIso());
  if (!engineRepo.setSuggestionStatus(db, ctx.workspaceId, suggestionId, "snoozed", nextMorning(new Date(), consent.quietEnd))) return { ok: false, message: "That card is gone." };
  engineRepo.insertFeedback(db, suggestionId, "not_now", null, nowIso());
  return { ok: true, message: "It will come back tomorrow." };
}

export function dismissSuggestion(ctx: WorkspaceContext, suggestionId: string, reason: "wrong" | "timing" | "too_personal" | null): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const suggestion = engineRepo.findSuggestion(db, ctx.workspaceId, suggestionId);
  if (!suggestion) return { ok: false, message: "That card is gone." };
  if (suggestion.status === "dismissed") {
    engineRepo.setLatestFeedbackReason(db, suggestionId, reason);
  } else {
    engineRepo.setSuggestionStatus(db, ctx.workspaceId, suggestionId, "dismissed");
    engineRepo.insertFeedback(db, suggestionId, "not_helpful", reason, nowIso());
  }
  return { ok: true, message: "Noted. The engine will learn from it." };
}

/** Takes back a Not now or Not helpful: the card returns and that feedback is removed. */
export function restoreSuggestion(ctx: WorkspaceContext, suggestionId: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const suggestion = engineRepo.findSuggestion(db, ctx.workspaceId, suggestionId);
  if (!suggestion || (suggestion.status !== "dismissed" && suggestion.status !== "snoozed")) return { ok: false, message: "Nothing to undo." };
  engineRepo.setSuggestionStatus(db, ctx.workspaceId, suggestionId, "shown");
  engineRepo.deleteLatestFeedback(db, suggestionId);
  return { ok: true, message: "Back as it was." };
}

/** Undo removes only what the engine created, for 7 days, and only while it is untouched. */
export function undoAction(ctx: WorkspaceContext, actionId: string, now = new Date()): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const action = engineRepo.findAction(db, ctx.workspaceId, actionId);
  if (!action) return { ok: false, message: "That action is gone." };
  if (action.undoneAt) return { ok: false, message: "Already undone." };
  if (!action.undo) return { ok: false, message: "This can't be undone." };
  if (now.getTime() - new Date(action.createdAt).getTime() > UNDO_WINDOW_MS) return { ok: false, message: "Undo was available for 7 days and has expired." };

  if (action.undo.type === "delete_task") {
    const taskId = action.undo.taskId;
    const task = tasksRepo.findTask(db, ctx.workspaceId, taskId);
    if (task) {
      if (task.status !== "pending" || task.attempts > 0) return { ok: false, message: `“${task.title}” has been worked on since, so it stays. Cancel it from Tasks if you don't need it.` };
      if (!tasksRepo.deleteUnstartedTask(db, ctx.workspaceId, taskId)) return { ok: false, message: `“${task.title}” has been worked on since, so it stays.` };
    }
  } else if (action.undo.type === "delete_objective") {
    const removed = deleteObjective(ctx, action.undo.objectiveId);
    if (!removed.ok && removed.reason !== "not_found") return { ok: false, message: "That objective could not be removed." };
  }
  engineRepo.setActionUndone(db, ctx.workspaceId, actionId, nowIso());
  return { ok: true, message: "Undone." };
}

/** Redo after an Undo: creates the same item again. */
export function redoAction(ctx: WorkspaceContext, actionId: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const action = engineRepo.findAction(db, ctx.workspaceId, actionId);
  if (!action?.undoneAt || !action.undo) return { ok: false, message: "Nothing to redo." };
  const item = action.undo.item;
  const engine = engineContext(ctx.workspaceId);
  if (!authorize(engine, "engine.create").allowed) return { ok: false, message: "The engine can't create anything right now." };
  let undo: engineRepo.UndoPlan;
  if (item.kind === "create_task") {
    const created = createTask(engine, { title: item.title, description: item.description, agentId: null, projectId: item.projectId, objectiveId: null, priority: "medium" });
    if (!created.ok) return { ok: false, message: "It could not be created again." };
    undo = { type: "delete_task", taskId: created.value.id, item };
  } else {
    if (!item.projectId) return { ok: false, message: "Its project is gone." };
    const created = createObjective(engine, { projectId: item.projectId, title: item.title, description: item.description, status: "not_started", priority: "medium", deadline: null });
    if (!created.ok) return { ok: false, message: "It could not be created again." };
    undo = { type: "delete_objective", objectiveId: created.value.id, item };
  }
  engineRepo.setActionUndo(db, ctx.workspaceId, actionId, undo);
  engineRepo.setActionUndone(db, ctx.workspaceId, actionId, null);
  return { ok: true, message: "Redone." };
}

/** "Don't do this on its own again": becomes a rule in What the engine knows, and the engine only suggests it from now on. */
export function neverOnItsOwn(ctx: WorkspaceContext, actionId: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const db = getDb();
  const action = engineRepo.findAction(db, ctx.workspaceId, actionId);
  if (!action) return { ok: false, message: "That action is gone." };
  const what = action.kind === "create_objective" ? "objectives" : "tasks";
  const sourceKind = `${NEVER_PREFIX}${action.kind}`;
  if (!engineRepo.listInsights(db, ctx.workspaceId).some((i) => i.sourceKind === sourceKind)) {
    engineRepo.insertInsight(db, ctx.workspaceId, { statement: `Never create ${what} on its own. Suggest them instead.`, sourceKind, confidence: "sure", origin: "stated" }, nowIso());
  }
  return { ok: true, message: "Noted in “What the engine knows”: it won't do this on its own again." };
}

// ------------------------------------------------------------------ controls

export function pauseEngine(ctx: WorkspaceContext, how: "day" | "week" | "until_on" | "resume"): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  // Resuming records the moment (a pause that ended now), so posts written during the pause are left to the
  // next check-in instead of all being reacted to at once.
  const until = how === "resume" ? nowIso() : how === "until_on" ? PAUSED_INDEFINITELY : new Date(Date.now() + (how === "day" ? 1 : 7) * DAY_MS).toISOString();
  engineRepo.setPausedUntil(getDb(), ctx.workspaceId, until, nowIso());
  return { ok: true, message: how === "resume" ? "The engine is back on." : "The engine is paused. Nothing runs until it's back on." };
}

export function setEngineSource(ctx: WorkspaceContext, source: keyof engineRepo.ConsentSources, on: boolean): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  engineRepo.setSource(getDb(), ctx.workspaceId, source, on, nowIso());
  return { ok: true, message: on ? "The engine may read this again." : "The engine won't read this." };
}

export type ScheduleInput = { frequency: string; quietStart: string; quietEnd: string; checkInTimes: string[]; reactions: boolean; maxCards: number };

export function updateEngineSchedule(ctx: WorkspaceContext, input: ScheduleInput): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  if (!FREQUENCIES.includes(input.frequency as Frequency)) return { ok: false, message: "Choose how often the engine checks in." };
  if (!isTime(input.quietStart) || !isTime(input.quietEnd)) return { ok: false, message: "Quiet hours need two times, like 21:00 and 07:00." };
  const times = [...new Set(input.checkInTimes.map((t) => t.trim()).filter(Boolean))];
  if (times.length < 1 || times.length > 3 || !times.every(isTime)) return { ok: false, message: "Give one to three check-in times, like 08:00." };
  if (input.maxCards !== 1 && input.maxCards !== 2) return { ok: false, message: "Each check-in may show one or two cards." };
  engineRepo.setSchedule(getDb(), ctx.workspaceId, { frequency: input.frequency as Frequency, quietStart: input.quietStart, quietEnd: input.quietEnd, checkInTimes: times.sort(), reactions: input.reactions, maxCards: input.maxCards }, nowIso());
  return { ok: true, message: "Saved." };
}

export function markFirstRunSeen(ctx: WorkspaceContext): void {
  if (ctx.actor.type === "user") engineRepo.markFirstRunSeen(getDb(), ctx.workspaceId, nowIso());
}

/** "Check in now": a manual run the owner asked for (still within the engine's limits). */
export async function checkInNow(ctx: WorkspaceContext): Promise<EngineRunOutcome | { status: "denied"; reason: string }> {
  if (ctx.actor.type !== "user") return { status: "denied", reason: "Only you can ask for a check-in." };
  return runEngine(ctx.workspaceId, { trigger: "manual", slot: `manual:${crypto.randomUUID()}`, focusPostId: null });
}

// ------------------------------------------------------------------ what the engine knows

export function editInsight(ctx: WorkspaceContext, id: string, statement: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  const text = statement.replace(/\s+/g, " ").trim();
  if (!text || text.length > 200) return { ok: false, message: "Keep it between 1 and 200 characters." };
  return engineRepo.updateInsight(getDb(), ctx.workspaceId, id, text, nowIso()) ? { ok: true, message: "Saved." } : { ok: false, message: "That item is gone." };
}

export function removeInsight(ctx: WorkspaceContext, id: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  return engineRepo.deleteInsight(getDb(), ctx.workspaceId, id) ? { ok: true, message: "Deleted." } : { ok: false, message: "That item is gone." };
}

/** Forgets what was learned from one of the engine's own actions. The action stays in Activity. */
function forgetOutcome(workspaceId: string, actionId: string): boolean {
  const action = engineRepo.findAction(getDb(), workspaceId, actionId);
  if (!action?.undo || action.undo.forgotten) return false;
  engineRepo.setActionUndo(getDb(), workspaceId, actionId, { ...action.undo, forgotten: true });
  return true;
}

export function removeFeedback(ctx: WorkspaceContext, id: string): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  return engineRepo.deleteFeedback(getDb(), ctx.workspaceId, id) || forgetOutcome(ctx.workspaceId, id) ? { ok: true, message: "Deleted." } : { ok: false, message: "That item is gone." };
}

/** Clears what the engine learned and the owner's feedback. Posts and the engine's past actions stay. */
export function forgetEverything(ctx: WorkspaceContext): CardResult {
  const denied = ownerOnly(ctx);
  if (denied) return denied;
  transaction((db) => {
    engineRepo.deleteAllInsights(db, ctx.workspaceId);
    engineRepo.deleteAllFeedback(db, ctx.workspaceId);
    for (const lesson of readLessons(ctx.workspaceId, new Date()).lessons) forgetOutcome(ctx.workspaceId, lesson.id);
  });
  return { ok: true, message: "The engine has forgotten what it learned. Your posts stay." };
}

export async function getKnowledge(ctx: WorkspaceContext) {
  await io();
  const db = getDb();
  const { lessons, outcomes } = readLessons(ctx.workspaceId, new Date());
  return {
    insights: engineRepo.listInsights(db, ctx.workspaceId),
    lessons: lessons.map(({ id, verdict, reason, text, at }) => ({ id, verdict, reason, text, at })),
    suggestsFirst: [...outcomes].filter(([, list]) => suggestsFirst(list)).map(([kind]) => (kind === "create_objective" ? "objectives" : "tasks")),
    policies: engineRepo.listPolicies(db, ctx.workspaceId),
  };
}

// ------------------------------------------------------------------ the scheduler's view

export type DueWork = { checkInSlot: string | null; reactionPostIds: string[] };

/** The end-to-end tests shorten the reaction delay (seconds instead of a minute); the app never sets this. */
function reactionDelayMs(): number {
  const configured = Number(process.env.EVOLUTION_ENGINE_REACTION_DELAY_MS);
  return Number.isInteger(configured) && configured >= 0 ? configured : REACTION_DELAY_MS;
}

/** What is due right now for a workspace (the scheduler claims each slot before running it). */
export function dueWork(workspaceId: string, now: Date): DueWork {
  const db = getDb();
  const consent = engineRepo.getConsent(db, workspaceId, now.toISOString());
  const settings: EngineSettings = consent;
  const slot = dueCheckInSlot(now, settings);
  // A check-in scheduled before the engine existed here (the moment v6 arrived) is never made up.
  const slotTime = slot ? new Date(`${slot.slice("check_in:".length)}:00`) : null;
  const beforeEngine = slotTime !== null && slotTime.getTime() < new Date(consent.createdAt).getTime();
  const dueCheckIn = slot && !beforeEngine && !engineRepo.hasRunForSlot(db, workspaceId, slot) ? slot : null;
  const recent = postsRepo.listPostsSince(db, workspaceId, new Date(now.getTime() - 60 * 60_000).toISOString(), 20);
  const pauseEnded = consent.pausedUntil;
  const dueReactions = recent
    .filter((p) => mayReact(now, { id: p.id, createdAt: p.createdAt, analysable: p.analysable, careFlag: p.careFlag, deleted: p.deletedAt !== null }, settings, reactionDelayMs()))
    // Written while the engine was paused: the next check-in sees it; no burst of reactions on resume.
    .filter((p) => pauseEnded === null || p.createdAt >= pauseEnded)
    .filter((p) => (PRIVATE_KINDS.includes(p.kind) ? consent.sources.thoughtsDiary : consent.sources.posts))
    .filter((p) => !engineRepo.hasRunForSlot(db, workspaceId, reactionSlot(p.id)))
    .map((p) => p.id)
    .reverse(); // oldest first
  // Only as much as the engine's share has room for this minute; the rest waits for a later tick
  // (still within the reaction window) instead of being claimed and refused.
  const usage = engineUsageToday(engineContext(workspaceId));
  const room = Math.max(0, usage.rateLimit - usage.requestsThisMinute);
  // A reaction is two requests: it reads the post, then writes.
  const reactionPostIds = dueReactions.slice(0, Math.floor(room / 2));
  const checkInSlot = dueCheckIn && room > reactionPostIds.length * 2 ? dueCheckIn : null;
  return { checkInSlot, reactionPostIds };
}
