import "server-only";
import { io } from "next/cache";
import { canMarkDone, wasMarkedDone } from "@/lib/domain/agent-tasks";
import { POST_KIND_LABELS } from "@/lib/domain/feed";
import { checkInTimesFor, stripPlaceholders, isQuiet, localDate, minutesOf, rankFeed, UNDO_WINDOW_MS, type FeedEntry, type SourceRef } from "@/lib/domain/engine";
import type { ActionView, ApprovalView, PostView, SuggestionView } from "@/components/home/cards";
import type { SourceLink } from "@/components/home/parts";
import { getActiveProvider } from "../ai";
import { getDb } from "../db/connection";
import * as tasksRepo from "../repositories/agent-tasks";
import * as engineRepo from "../repositories/engine";
import { listObjectives } from "../repositories/objectives";
import * as postsRepo from "../repositories/posts";
import { listProjects } from "../repositories/projects";
import { engineUsageToday, getUsageToday } from "../security/permissions";
import { engineContext, type WorkspaceContext } from "../workspace-context";
import { schedulerHealth, type SchedulerHealth } from "../engine/scheduler";

/**
 * Home's feed (docs/social/feed.md §B): the owner's posts and the engine's
 * cards, ordered by relevance to the owner's work (rankFeed), each with its
 * "Why am I seeing this?". The feed has an end: it covers the last 14 days,
 * and "Show earlier" opens the rest once, on request. Real data only.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const FEED_DAYS = 14;
/** A care card stays attached to a post for this long; after that a quiet line remains. */
export const CARE_CARD_MS = 3 * DAY_MS;

export type HomeItem =
  | { type: "post"; key: string; post: PostView; care: "card" | "line" | null }
  | { type: "suggestion"; key: string; suggestion: SuggestionView }
  | { type: "action"; key: string; action: ActionView }
  | { type: "approval"; key: string; approval: ApprovalView };

export type HomeFeed = { items: HomeItem[]; earlierCount: number; showingEarlier: boolean };

function when(now: Date, iso: string): string {
  const date = new Date(iso);
  const time = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / DAY_MS);
  if (days <= 0) return `today ${time}`;
  if (days === 1) return `yesterday ${time}`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export async function getHomeFeed(ctx: WorkspaceContext, options: { earlier?: boolean } = {}): Promise<HomeFeed> {
  await io();
  const db = getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const since = new Date(now.getTime() - FEED_DAYS * DAY_MS).toISOString();

  const posts = options.earlier ? postsRepo.listPostsSince(db, ctx.workspaceId, "0000", 200) : postsRepo.listPostsSince(db, ctx.workspaceId, since, 50);
  const earlierCount = options.earlier ? 0 : postsRepo.countPostsBefore(db, ctx.workspaceId, since);
  const suggestions = engineRepo.listVisibleSuggestions(db, ctx.workspaceId, since, nowIso);
  const actions = engineRepo.listActionsSince(db, ctx.workspaceId, since, 30);
  const approvals = engineRepo.listApprovals(db, ctx.workspaceId, since);

  // Labels for the "Why: drawn from" links, read from the workspace itself.
  const projects = new Map(listProjects(db, ctx.workspaceId).map((p) => [p.id, p]));
  const objectives = new Map(listObjectives(db, ctx.workspaceId).map((o) => [o.id, o]));
  const tasks = new Map(tasksRepo.listTasks(db, ctx.workspaceId).map((t) => [t.id, t]));
  const postById = new Map(posts.map((p) => [p.id, p]));
  const excerpt = (text: string) => (text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text);
  const link = (ref: SourceRef): SourceLink | null => {
    switch (ref.kind) {
      case "post": {
        const post = postById.get(ref.id) ?? postsRepo.findPost(db, ctx.workspaceId, ref.id);
        return post && !post.deletedAt ? { label: excerpt(post.body || POST_KIND_LABELS[post.kind]), kind: `your ${POST_KIND_LABELS[post.kind].toLowerCase()}`, href: `/#post-${post.id}` } : null;
      }
      case "objective": {
        const o = objectives.get(ref.id);
        return o ? { label: o.title, kind: "objective", href: `/projects/${o.projectId}` } : null;
      }
      case "task": {
        const t = tasks.get(ref.id);
        return t ? { label: t.title, kind: "agent task", href: `/agents/tasks/${t.id}` } : null;
      }
      case "project": {
        const p = projects.get(ref.id);
        return p ? { label: p.name, kind: "project", href: `/projects/${p.id}` } : null;
      }
      default:
        return null;
    }
  };
  const links = (refs: SourceRef[]) => refs.map(link).filter((l): l is SourceLink => l !== null);

  const openObjectivesByProject = new Map<string, number>();
  for (const o of objectives.values()) if (o.status !== "completed") openObjectivesByProject.set(o.projectId, (openObjectivesByProject.get(o.projectId) ?? 0) + 1);

  const entries: FeedEntry[] = [
    ...approvals.filter((a) => a.status === "pending" || now.getTime() - new Date(a.decidedAt ?? a.createdAt).getTime() < DAY_MS).map((a) => ({ type: "approval" as const, id: a.id, createdAt: a.createdAt })),
    ...actions.map((a) => ({ type: "action" as const, id: a.id, createdAt: a.createdAt, undone: a.undoneAt !== null })),
    ...suggestions.map((s) => ({ type: "suggestion" as const, id: s.id, createdAt: s.createdAt, sourceCount: s.sources.length })),
    ...posts.map((p, index) => ({
      type: "post" as const,
      id: p.id,
      createdAt: p.createdAt,
      projectName: p.projectName,
      openObjectives: p.projectId ? openObjectivesByProject.get(p.projectId) ?? 0 : 0,
      latest: index === 0,
    })),
  ];

  const approvalById = new Map(approvals.map((a) => [a.id, a]));
  const actionById = new Map(actions.map((a) => [a.id, a]));
  const suggestionById = new Map(suggestions.map((s) => [s.id, s]));

  const items = rankFeed(entries, now).map((entry): HomeItem => {
    switch (entry.type) {
      case "approval": {
        const a = approvalById.get(entry.id)!;
        return {
          type: "approval",
          key: `approval-${a.id}`,
          approval: { id: a.id, summary: a.summary, reason: a.reason, leavesMachine: a.leavesMachine, when: when(now, a.createdAt), status: a.status, outcome: a.outcome, sources: links(a.sources), why: entry.why },
        };
      }
      case "action": {
        const a = actionById.get(entry.id)!;
        const made = a.undo?.type === "delete_task" ? tasks.get(a.undo.taskId) : undefined;
        const withinWindow = now.getTime() - new Date(a.createdAt).getTime() < UNDO_WINDOW_MS;
        return {
          type: "action",
          key: `action-${a.id}`,
          action: {
            id: a.id,
            tier: a.tier,
            summary: stripPlaceholders(a.summary),
            reason: stripPlaceholders(a.reason),
            when: when(now, a.createdAt),
            rule: a.policyDescription,
            sources: links(a.sources),
            canUndo: a.undo !== null && a.undoneAt === null && withinWindow,
            undone: a.undoneAt !== null,
            task: made && (canMarkDone(made) || wasMarkedDone(made)) ? { id: made.id, done: wasMarkedDone(made) } : null,
            why: entry.why,
          },
        };
      }
      case "suggestion": {
        const s = suggestionById.get(entry.id)!;
        const title = s.actionPayload && "title" in s.actionPayload && typeof s.actionPayload.title === "string" ? s.actionPayload.title : null;
        return {
          type: "suggestion",
          key: `suggestion-${s.id}`,
          suggestion: {
            id: s.id,
            body: stripPlaceholders(s.body),
            when: when(now, s.createdAt),
            confidence: s.confidence,
            doIt: title ? `${s.actionKind === "objective" ? "add the objective" : "add the task"} “${excerpt(title)}”` : null,
            sources: links(s.sources),
            why: entry.why,
          },
        };
      }
      case "post": {
        const p = postById.get(entry.id)!;
        const care = p.careFlag ? (now.getTime() - new Date(p.createdAt).getTime() < CARE_CARD_MS ? "card" : "line") : null;
        return {
          type: "post",
          key: `post-${p.id}`,
          care,
          post: {
            id: p.id,
            kindLabel: p.kind === "project" ? "Finished project" : POST_KIND_LABELS[p.kind],
            body: p.body,
            when: when(now, p.createdAt),
            projectName: p.projectName,
            analysable: p.analysable,
            careFlag: p.careFlag,
            media: p.media.map((m) => ({ id: m.id, kind: m.kind, url: `/api/media/${m.id}` })),
            why: p.careFlag ? "Your post. The engine keeps it out of its work and only offers support." : entry.why,
          },
        };
      }
    }
  });

  return { items, earlierCount, showingEarlier: Boolean(options.earlier) };
}

// ---------------------------------------------------------------- the Today panel

export type TodayFacts = {
  readyTasks: number;
  dueThisWeek: number;
  usage: { tokens: number; limit: number };
  engine: {
    tokens: number;
    limit: number;
    paused: boolean;
    nextCheckIn: string | null;
    quiet: string | null;
    hasProvider: boolean;
    scheduler: SchedulerHealth;
    lastLook: { at: string; text: string } | null;
  };
};

const LOOK_NAMES: Record<string, string> = { reaction: "Looked at your post", check_in: "Checked in", manual: "Looked when you asked" };

/** The engine's latest look, in plain words, including when it found nothing worth a card. */
export function lastLookText(look: engineRepo.LastLook): string {
  const what = LOOK_NAMES[look.trigger] ?? "Looked";
  if (look.status === "succeeded") {
    const made = look.cards + look.actions;
    return made === 0 ? `${what}: nothing worth a card this time.` : `${what}: ${made} ${made === 1 ? "card" : "cards"}.`;
  }
  if (look.status === "skipped") return `${what}: skipped. ${look.message ?? ""}`.trim();
  if (look.code === "invalid_output") return `${what}: no usable reply from the model${look.trigger === "reaction" ? "" : ", even after one retry"}, so nothing was shown.`;
  return `${what}: it didn't finish. ${look.message ?? ""}`.trim();
}

/** The next check-in the scheduler will run, as "13:00" or "tomorrow 08:00"; null when none is coming. */
export function nextCheckInLabel(now: Date, consent: engineRepo.EngineConsent): string | null {
  if (consent.paused) return null;
  const times = checkInTimesFor(consent).filter((t) => {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minutesOf(t));
    return !isQuiet(at, consent.quietStart, consent.quietEnd);
  });
  if (times.length === 0) return null;
  const minutes = now.getHours() * 60 + now.getMinutes();
  const later = times.find((t) => minutesOf(t) > minutes);
  return later ?? `tomorrow ${times[0]}`;
}

export async function getTodayFacts(ctx: WorkspaceContext): Promise<TodayFacts> {
  await io();
  const db = getDb();
  const now = new Date();
  const today = localDate(now);
  const weekAhead = localDate(new Date(now.getTime() + 7 * DAY_MS));
  const consent = engineRepo.getConsent(db, ctx.workspaceId, now.toISOString());
  const engine = engineUsageToday(engineContext(ctx.workspaceId));
  return {
    readyTasks: tasksRepo
      .listTasks(db, ctx.workspaceId)
      .filter((t) => (t.status === "pending" || t.status === "queued") && t.agentId !== null && t.coordinationId === null).length,
    dueThisWeek: listObjectives(db, ctx.workspaceId).filter((o) => o.status !== "completed" && o.deadline !== null && o.deadline >= today && o.deadline <= weekAhead).length,
    usage: getUsageToday(ctx),
    engine: {
      tokens: engine.tokens,
      limit: engine.limit,
      paused: consent.paused,
      nextCheckIn: nextCheckInLabel(now, consent),
      quiet: consent.quietStart === consent.quietEnd ? null : `${consent.quietStart}–${consent.quietEnd}`,
      hasProvider: getActiveProvider() !== null,
      scheduler: schedulerHealth(),
      lastLook: (() => {
        const look = engineRepo.lastLook(db, ctx.workspaceId);
        return look ? { at: look.at, text: lastLookText(look) } : null;
      })(),
    },
  };
}

// ---------------------------------------------------------------- Activity: the engine's own log

export type EngineLogEntry = { id: string; when: string; tier: "autonomous" | "policy"; summary: string; reason: string; rule: string | null; undone: boolean };

/** Every action the engine took in the last 30 days, with its reason (Activity). */
export async function getEngineLog(ctx: WorkspaceContext, limit = 50): Promise<EngineLogEntry[]> {
  await io();
  const since = new Date(Date.now() - 30 * DAY_MS).toISOString();
  return engineRepo.listActionsSince(getDb(), ctx.workspaceId, since, limit).map((a) => ({
    id: a.id,
    when: a.createdAt,
    tier: a.tier,
    summary: stripPlaceholders(a.summary),
    reason: stripPlaceholders(a.reason),
    rule: a.policyDescription,
    undone: a.undoneAt !== null,
  }));
}
