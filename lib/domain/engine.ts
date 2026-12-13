/**
 * The engine's voice (docs/social/feed.md §C): its share of the limits, when
 * it may speak, how its model reply is read, and how Home is ordered.
 * Pure functions only; the server enforces them (server/services/engine.ts).
 */

// ---------------------------------------------------------------------------
// Limits: its own small share, so it can never exhaust the owner's.

export const ENGINE_SHARE = { tokenFraction: 0.2, requestsPerMinute: 2 } as const;

export function engineDailyTokenLimit(workspaceDailyLimit: number): number {
  return Math.floor(workspaceDailyLimit * ENGINE_SHARE.tokenFraction);
}

/** Undo stays available for this long after an action. */
export const UNDO_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// When it may speak.

export const FREQUENCIES = ["off", "low", "normal", "high"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  off: "Off",
  low: "Low · 1 a day",
  normal: "Normal · 3 a day",
  high: "High · 5 a day",
};

export type EngineSettings = {
  paused: boolean;
  frequency: Frequency;
  quietStart: string;
  quietEnd: string;
  checkInTimes: string[];
  reactions: boolean;
  maxCards: number;
};

/** A paused engine is paused until this far-off date when "until I turn it back on" is chosen. */
export const PAUSED_INDEFINITELY = "9999-12-31T00:00:00.000Z";

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isTime(value: string): boolean {
  return TIME.test(value);
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function timeOf(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Quiet hours may wrap past midnight (21:00–07:00). Equal start and end means none. */
export function isQuiet(now: Date, start: string, end: string): boolean {
  const n = now.getHours() * 60 + now.getMinutes();
  const s = minutesOf(start);
  const e = minutesOf(end);
  if (s === e) return false;
  return s < e ? n >= s && n < e : n >= s || n < e;
}

/** The check-in times a frequency gives, from the owner's chosen times (sorted). */
export function checkInTimesFor(settings: Pick<EngineSettings, "frequency" | "checkInTimes">): string[] {
  const times = [...new Set(settings.checkInTimes.filter(isTime))].sort();
  if (settings.frequency === "off" || times.length === 0) return [];
  if (settings.frequency === "low") return [times[Math.floor((times.length - 1) / 2)]];
  if (settings.frequency === "normal") return times;
  const extra: string[] = [];
  for (let i = 0; i + 1 < times.length; i++) extra.push(timeOf(Math.round((minutesOf(times[i]) + minutesOf(times[i + 1])) / 2)));
  return [...new Set([...times, ...extra])].sort().slice(0, 5);
}

export function localDate(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/**
 * The check-in due now, as a slot key, or null. Only the latest time today
 * that has passed counts: a closed app does not catch up on missed check-ins,
 * it runs at most the most recent one. The slot key is stored with a unique
 * index, so the same check-in can never run twice.
 */
export function dueCheckInSlot(now: Date, settings: EngineSettings): string | null {
  if (settings.paused || isQuiet(now, settings.quietStart, settings.quietEnd)) return null;
  const n = now.getHours() * 60 + now.getMinutes();
  const passed = checkInTimesFor(settings).filter((t) => minutesOf(t) <= n);
  const latest = passed.at(-1);
  if (!latest || isQuiet(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minutesOf(latest)), settings.quietStart, settings.quietEnd)) {
    return null;
  }
  return `check_in:${localDate(now)}T${latest}`;
}

/** A live reaction waits this long, so the owner can still edit or mark "Never analyse"… */
export const REACTION_DELAY_MS = 60_000;
/** …and is not sent after this long (the next check-in covers older posts). */
export const REACTION_WINDOW_MS = 30 * 60_000;

export type ReactionCandidate = { id: string; createdAt: string; analysable: boolean; careFlag: boolean; deleted: boolean };

/** Whether the engine may react to this post now. At most one reaction per post (its slot key is unique). */
export function mayReact(now: Date, post: ReactionCandidate, settings: EngineSettings, delayMs: number = REACTION_DELAY_MS): boolean {
  if (settings.paused || !settings.reactions || settings.frequency === "off") return false;
  if (!post.analysable || post.careFlag || post.deleted) return false;
  if (isQuiet(now, settings.quietStart, settings.quietEnd)) return false;
  const age = now.getTime() - new Date(post.createdAt).getTime();
  return age >= delayMs && age <= REACTION_WINDOW_MS;
}

export const reactionSlot = (postId: string) => `reaction:${postId}`;

// ---------------------------------------------------------------------------
// Reading the model's reply. Its words are untrusted: only an allowlisted,
// well-formed shape survives, every card must cite a real source, and no
// reply can ever produce a protected action or an approval request.

export const CONFIDENCES = ["tentative", "fairly", "sure"] as const;
export type Confidence = (typeof CONFIDENCES)[number];
export const CONFIDENCE_LABELS: Record<Confidence, string> = { tentative: "Tentative", fairly: "Fairly sure", sure: "Sure" };

export const SOURCE_KINDS = ["post", "objective", "task", "project", "run", "insight"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];
export type SourceRef = { kind: SourceKind; id: string };

/** The only things the engine may do from a model reply: create inside the workspace. */
export const AUTONOMOUS_ACTION_KINDS = ["create_task", "create_objective"] as const;
export type AutonomousActionKind = (typeof AUTONOMOUS_ACTION_KINDS)[number];

export type ProposedAction = { kind: AutonomousActionKind; title: string; description: string; projectId: string | null };

export type ParsedCard = {
  body: string;
  confidence: Confidence;
  sources: SourceRef[];
  action: ProposedAction | null;
  /** Act on its own (clearly useful, cheap to undo) or only suggest (tentative). */
  mode: "act" | "suggest";
};

export type ParsedInsight = { statement: string; sourceKind: SourceKind; confidence: Confidence };

export type ParsedReply = { ok: true; cards: ParsedCard[]; insights: ParsedInsight[]; dropped: string[] } | { ok: false; reason: string };

/** Words that pressure instead of help (CLAUDE.md §4b). A card containing one is dropped. */
export const FORBIDDEN_PHRASES = [
  "falling behind",
  "don't miss",
  "last chance",
  "hurry",
  "you failed",
  "you should be ashamed",
  "streak",
  "act now",
  "before it's too late",
] as const;

export function containsForbiddenPhrase(text: string): string | null {
  const lower = text.toLowerCase().replace(/[‘’]/g, "'");
  return FORBIDDEN_PHRASES.find((phrase) => lower.includes(phrase)) ?? null;
}

export type KnownSources = Record<SourceKind, ReadonlySet<string>>;

/**
 * Removes bracketed hints a model copied from the reply format into its own text, such as
 * "<one or two kind sentences to the person>Try setting aside…". Used on replies and on display.
 */
export function stripPlaceholders(value: string): string {
  return value.replace(/<[^<>]{1,80}>/g, " ").replace(/\s+/g, " ").trim();
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = stripPlaceholders(value);
  return trimmed.length === 0 ? null : trimmed.slice(0, max);
}

/** The first {...} block in a reply (small models often wrap JSON in prose or code fences). */
function extractJson(reply: string): unknown {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try {
    return JSON.parse(reply.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

/**
 * A copied placeholder rather than words of the model's own: no letters ("..."), a bracketed hint
 * ("<one thing you learned>"), or the format's own wording. Small local models do copy them.
 */
export function isPlaceholderText(value: string): boolean {
  const t = value.trim();
  return !/\p{L}{2}/u.test(t) || /^[<[{][\s\S]*[>\]}]$/.test(t) || /^(one or two kind sentences|one thing you learned|short task title|what to do|an id from the data)\b/i.test(t);
}

/** The engine's own sentence for a card whose text was a placeholder but whose action is real. */
function bodyForAction(action: ProposedAction): string {
  return action.kind === "create_task" ? `A task could help with this: “${action.title}”.` : `An objective could help with this: “${action.title}”.`;
}

/**
 * The exact reply structure parseEngineReply expects, as a JSON schema. The local runtime is asked to
 * keep the model to it (structured outputs), so the model fills in fields instead of copying a format;
 * parseEngineReply still checks everything, as the backup layer.
 */
export function engineReplySchema(maxCards: number): Record<string, unknown> {
  const confidence = { type: "string", enum: [...CONFIDENCES] };
  const card = {
    type: "object",
    properties: {
      body: { type: "string", minLength: 10, maxLength: 400 },
      confidence,
      sources: {
        type: "array",
        minItems: 1,
        maxItems: 6,
        items: {
          type: "object",
          properties: { kind: { type: "string", enum: [...SOURCE_KINDS] }, id: { type: "string", minLength: 1 } },
          required: ["kind", "id"],
          additionalProperties: false,
        },
      },
      action: {
        type: "object",
        properties: {
          kind: { type: "string", enum: [...AUTONOMOUS_ACTION_KINDS] },
          title: { type: "string", minLength: 3, maxLength: 120 },
          description: { type: "string", maxLength: 1_000 },
          projectId: { type: "string" },
        },
        required: ["kind", "title", "description"],
        additionalProperties: false,
      },
    },
    required: ["body", "confidence", "sources"],
    additionalProperties: false,
  };
  const insight = {
    type: "object",
    properties: { statement: { type: "string", minLength: 5, maxLength: 200 }, source_kind: { type: "string", enum: [...SOURCE_KINDS] }, confidence },
    required: ["statement", "source_kind", "confidence"],
    additionalProperties: false,
  };
  return {
    type: "object",
    properties: { cards: { type: "array", maxItems: maxCards, items: card }, insights: { type: "array", maxItems: 3, items: insight } },
    required: ["cards", "insights"],
    additionalProperties: false,
  };
}

export function parseEngineReply(reply: string, known: KnownSources, maxCards: number): ParsedReply {
  const data = extractJson(reply);
  if (!data || typeof data !== "object") return { ok: false, reason: "The reply was not the expected JSON." };
  const raw = data as { cards?: unknown; insights?: unknown };
  if (!Array.isArray(raw.cards) || (raw.insights !== undefined && !Array.isArray(raw.insights))) {
    return { ok: false, reason: "The reply did not have the engine's reply structure." };
  }
  const dropped: string[] = [];
  const cards: ParsedCard[] = [];

  for (const item of Array.isArray(raw.cards) ? raw.cards : []) {
    if (cards.length >= maxCards) {
      dropped.push("over the card limit");
      break;
    }
    if (!item || typeof item !== "object") continue;
    const card = item as Record<string, unknown>;
    const written = text(card.body, 400)?.replaceAll("!", ".") ?? null;
    const ownWords = written !== null && !isPlaceholderText(written) ? written : null;
    const forbidden = ownWords ? containsForbiddenPhrase(ownWords) : null;
    if (forbidden) {
      dropped.push(`a card with pressuring words (“${forbidden}”)`);
      continue;
    }
    const sources = (Array.isArray(card.sources) ? card.sources : [])
      .map((s) => (s && typeof s === "object" ? (s as Record<string, unknown>) : {}))
      .filter((s): s is { kind: SourceKind; id: string } => SOURCE_KINDS.includes(s.kind as SourceKind) && typeof s.id === "string")
      .filter((s) => known[s.kind].has(s.id))
      .slice(0, 6)
      .map((s) => ({ kind: s.kind, id: s.id }));
    if (sources.length === 0) {
      dropped.push("a card with no real source");
      continue;
    }
    const confidence: Confidence = CONFIDENCES.includes(card.confidence as Confidence) ? (card.confidence as Confidence) : "tentative";

    let action: ProposedAction | null = null;
    if (card.action && typeof card.action === "object") {
      const a = card.action as Record<string, unknown>;
      if (!AUTONOMOUS_ACTION_KINDS.includes(a.kind as AutonomousActionKind)) {
        // Anything else (publish, message, share, delete, spend…) is never done from a reply, and never
        // becomes an approval request either: the whole card is dropped.
        dropped.push(`a card asking for “${String(a.kind).slice(0, 40)}”, which the engine may not do`);
        continue;
      }
      const rawTitle = text(a.title, 120);
      const title = rawTitle && !isPlaceholderText(rawTitle) && !containsForbiddenPhrase(rawTitle) ? rawTitle : null;
      const projectId = typeof a.projectId === "string" && known.project.has(a.projectId) ? a.projectId : null;
      if (title && (a.kind === "create_task" || projectId)) {
        action = { kind: a.kind as AutonomousActionKind, title, description: text(a.description, 1_000) ?? "", projectId };
      } else {
        dropped.push("an action without a title or project");
      }
    }
    // A placeholder instead of the card's text: an action with a real title still speaks for itself,
    // in the engine's own fixed words; without one there is nothing to show.
    const body = ownWords ?? (action ? bodyForAction(action) : null);
    if (!body) {
      dropped.push("a card with no text of its own");
      continue;
    }
    cards.push({ body, confidence, sources, action, mode: action && confidence !== "tentative" ? "act" : "suggest" });
  }

  const insights: ParsedInsight[] = [];
  for (const item of Array.isArray(raw.insights) ? raw.insights : []) {
    if (insights.length >= 3 || !item || typeof item !== "object") break;
    const i = item as Record<string, unknown>;
    const statement = text(i.statement, 200);
    if (!statement || isPlaceholderText(statement) || containsForbiddenPhrase(statement)) continue;
    insights.push({
      statement,
      sourceKind: SOURCE_KINDS.includes(i.source_kind as SourceKind) ? (i.source_kind as SourceKind) : "post",
      confidence: CONFIDENCES.includes(i.confidence as Confidence) ? (i.confidence as Confidence) : "tentative",
    });
  }
  return { ok: true, cards, insights, dropped };
}

// ---------------------------------------------------------------------------
// Ordering Home: relevance to the owner's work, never popularity.

export type FeedEntry =
  | { type: "approval"; id: string; createdAt: string }
  | { type: "action"; id: string; createdAt: string; undone: boolean }
  | { type: "suggestion"; id: string; createdAt: string; sourceCount: number }
  | { type: "post"; id: string; createdAt: string; projectName: string | null; openObjectives: number; latest: boolean };

export type RankedEntry = FeedEntry & { score: number; why: string };

function ago(now: Date, iso: string): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * Scores each entry by what it means for the owner's work: a request waiting
 * for a yes first, then what the engine just did (so it can be undone), its
 * suggestions, and the owner's posts, newer and project-linked ones higher.
 * Every entry carries the plain reason for its place ("Why am I seeing this?").
 */
export function rankFeed(entries: FeedEntry[], now: Date): RankedEntry[] {
  return entries
    .map((entry): RankedEntry => {
      const hours = Math.max(0, (now.getTime() - new Date(entry.createdAt).getTime()) / 3_600_000);
      const fresh = Math.exp(-hours / 48);
      switch (entry.type) {
        case "approval":
          return { ...entry, score: 100 + fresh, why: "It is waiting for your yes. Nothing happens until you decide." };
        case "action":
          return {
            ...entry,
            score: (entry.undone ? 20 : 60) + 20 * fresh,
            why: entry.undone
              ? `You undid this ${ago(now, entry.createdAt)}; it stays here so you can redo it.`
              : `The engine did this ${ago(now, entry.createdAt)} inside your workspace. It is shown so you can check it, and undo it.`,
          };
        case "suggestion":
          return {
            ...entry,
            score: 45 + 20 * fresh + Math.min(entry.sourceCount, 3),
            why: `Drawn from ${entry.sourceCount} of your own ${entry.sourceCount === 1 ? "source" : "sources"}, ${ago(now, entry.createdAt)}.`,
          };
        case "post": {
          const linked = entry.projectName && entry.openObjectives > 0;
          return {
            ...entry,
            score: 40 * fresh + (linked ? 15 : 0) + (entry.latest ? 10 : 0),
            why: linked
              ? `Your post about ${entry.projectName}, which has ${entry.openObjectives} open ${entry.openObjectives === 1 ? "objective" : "objectives"}.`
              : entry.latest
                ? "Your latest post."
                : `Your post from ${ago(now, entry.createdAt)}. Newer and project-linked posts come first.`,
          };
        }
      }
    })
    .sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
}
