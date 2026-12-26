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
  /** How the person did the work, in their own sentences; null when the post doesn't say. */
  method: string | null;
};

/** The owner's own text the reply is checked against: each post's body by id, and all data together. */
export type EngineTexts = { posts: ReadonlyMap<string, string>; all: string; focusPostId?: string | null };

const STOP_WORDS = new Set(
  "about after again also always been before being both could does doing done each even every from have having here into just like made make more most much only other over same should some such than that their them then there these they this those through very what when where which while will with would your yours you're they're it's".split(" "),
);

/** The content words of a text (four letters or more, not common words), lower-cased. */
export function keyWords(text: string): string[] {
  return (text.toLowerCase().match(/\p{L}[\p{L}\p{N}'’-]*|\p{N}+/gu) ?? []).filter((w) => (w.length >= 4 || /^\p{N}+$/u.test(w)) && !STOP_WORDS.has(w));
}

/** Words match on their first five letters, so "measured" finds "measure" and "spokes" finds "spoke". */
const stem = (word: string) => word.slice(0, 5);

/** The share (0–1) of a text's key words that also appear in the source; 0 when it has none. */
export function shareOfWordsIn(text: string, source: string): number {
  const words = keyWords(text);
  if (words.length === 0) return 0;
  const available = new Set(keyWords(source).map(stem));
  return words.filter((w) => available.has(stem(w))).length / words.length;
}

/** A method is honest only when most of its key words come from the post itself (never invented). */
export function methodIsFromPost(method: string, postText: string): boolean {
  return shareOfWordsIn(method, postText) >= 0.6;
}

/**
 * How the engine reads a new post: it is cut into sentences, and the model says of each one whether it tells
 * what the person DID, something still OPEN (to do, planned, not working, unanswered), or OTHER (a result, a
 * remark, how the day went). It can't skip a sentence, and everything shown later is the person's own words.
 */
export const SENTENCE_LABELS = ["did", "open", "other"] as const;
export type SentenceLabel = (typeof SENTENCE_LABELS)[number];
/** Later sentences are still in the data; they are only not labelled. */
export const MAX_SENTENCES = 12;

const ABBREVIATION = /\b(e\.g|i\.e|approx|vs|mr|mrs|ms|dr|st)\.$/i;

export function sentencesOf(post: string): string[] {
  const pieces = post.split(/\n+|(?<=[.!?…]["'”’)]?)\s+(?=["'“‘(]?[\p{Lu}\p{N}])/u);
  // "Named by date, e.g. 2026-11-03" is one sentence.
  return pieces
    .reduce<string[]>((all, piece) => (all.length > 0 && ABBREVIATION.test(all[all.length - 1]) ? [...all.slice(0, -1), `${all[all.length - 1]} ${piece}`] : [...all, piece]), [])
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => /\p{L}{2}/u.test(s))
    .slice(0, MAX_SENTENCES);
}

/** What the person has not done yet: a plan or a wish is never part of how they did it. */
const NOT_DONE_YET = /\b(i|we|you)([’']ll| will| want to| need to| plan to| should| still have to| am going to|[’']m going to)\b|\b(next time|next week|tomorrow|want to|need to|plan to|going to)\b/i;

export type PostReading = {
  /** The person's own sentences on how they did it; empty when the post doesn't say. */
  did: string[];
  /** The person's own sentences on what is still open. */
  open: string[];
};

/** The model's labels, checked: every sentence needs a real label, or the whole reading is thrown away (null). */
export function readLabels(raw: unknown, sentences: readonly string[]): PostReading | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || sentences.length === 0) return null;
  const labels = sentences.map((_, i) => (raw as Record<string, unknown>)[`s${i + 1}`]);
  if (!labels.every((l) => SENTENCE_LABELS.includes(l as SentenceLabel))) return null;
  // A plan is open, whatever the model called it.
  const settled = sentences.map((s, i) => (labels[i] === "did" && NOT_DONE_YET.test(s) ? "open" : labels[i]));
  return { did: sentences.filter((s, i) => settled[i] === "did" && !containsContactDetails(s)), open: sentences.filter((_, i) => settled[i] === "open") };
}

/** Two short texts that say the same thing in nearly the same words. */
export function sameThing(a: string, b: string): boolean {
  if (a.trim().toLowerCase() === b.trim().toLowerCase()) return true;
  return Math.min(shareOfWordsIn(a, b), shareOfWordsIn(b, a)) >= 0.7;
}

/** The person's text is about someone else too, so a pronoun can rightly mean them. */
const OTHER_PEOPLE = /\b(mother|mom|mum|father|dad|sister|brother|daughter|son|wife|husband|partner|girlfriend|boyfriend|friend|aunt|uncle|cousin|niece|nephew|grand\w+|boss|manager|teacher|colleague|coworker|client|customer|neighbou?r)s?\b/i;
const GENDERED = /\b(she|he|her|hers|him|his|herself|himself)\b/i;

/** "She freezes…" about a person who never said so. Pronouns are fine when the person's own text uses them (about someone else). */
export function guessesGender(value: string, source: string): boolean {
  return GENDERED.test(value) && !GENDERED.test(source) && !OTHER_PEOPLE.test(source);
}

/**
 * What an insight may never be (CLAUDE.md §4b, best interest): a personality trait, a feeling or mood, a need
 * ("you seem to need help"), or anything medical or psychological. Only things the person stated are kept.
 */
const NOT_STATED = [
  { label: "a guess about the person", pattern: /\b(seems?|appears?|probably|likely|must be|are aware|is aware|tend to)\b/i },
  { label: "a need", pattern: /\b(needs?|needed) (help|support|guidance|to (learn|work on|improve))\b|\bstruggl/i },
  {
    label: "a personality trait",
    pattern: /\b(meticulous|attention to detail|detail[- ]oriented|perfectionis|disciplined|motivated|lazy|thoughtful|introvert|extrovert|personality|prioriti[sz]e|values?|valued|confident|insecure|ambitious|careful person|hard[- ]working)\b/i,
  },
  {
    label: "a feeling or mood",
    pattern: /\b(feels?|feeling|felt|mood|anxious|anxiety|stress(ed)?|sad|happy|lonely|depress\w*|overwhelm\w*|frustrat\w*|worr(y|ied)|afraid|fears?|upset|angry|burn(ed|t)? out|emotion\w*)\b/i,
  },
  {
    label: "a medical or psychological claim",
    pattern: /\b(diagnos\w*|disorder|adhd|ocd|autis\w*|therap\w*|mental health|symptoms?|illness|sick|trauma\w*|psycholog\w*|medicat\w*|injur\w*|pain|sore|ach(e|es|ing|y)|cramp\w*|hurts?|hurting|stiff|tight|exhausted)\b/i,
  },
] as const;

/** An email address, phone number or web address: never kept as something learned, never shown on a card. */
const CONTACT_DETAILS = /[\w.+-]+@[\w-]+\.[\w.]+|\(\d{3}\)\s?\d{3}[-. ]\d{4}|\b(\d{3}[-. ])?\d{3}[-. ]\d{4}\b|\+\d{1,3}[\d -]{7,}\d|\bhttps?:\/\/|\bwww\./i;

export function containsContactDetails(text: string): boolean {
  return CONTACT_DETAILS.test(text);
}

/** Why an insight is not something the person stated, or null when it may be kept. */
export function insightProblem(statement: string, sourceText?: string): string | null {
  if (containsContactDetails(statement)) return "contact details";
  const hit = NOT_STATED.find((rule) => rule.pattern.test(statement));
  if (hit) return hit.label;
  // With the data at hand, most of its words must come from what the person wrote.
  if (sourceText !== undefined && shareOfWordsIn(statement, sourceText) < 0.5) return "not something their data says";
  return null;
}

export type ParsedInsight = { statement: string; sourceKind: SourceKind; confidence: Confidence };

export type ParsedReply = { ok: true; reading: PostReading | null; cards: ParsedCard[]; insights: ParsedInsight[]; dropped: string[] } | { ok: false; reason: string };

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
export function engineReplySchema(maxCards: number, sourceIds?: readonly string[], sentences = 0): Record<string, unknown> {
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
          // With the call's real ids, a card cannot cite one that does not exist.
          properties: { kind: { type: "string", enum: [...SOURCE_KINDS] }, id: sourceIds ? { type: "string", enum: [...sourceIds] } : { type: "string", minLength: 1 } },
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
    // The sentences come first, one field each, so the model has read the whole post before it writes a card.
    properties: {
      ...(sentences > 0
        ? {
            sentences: {
              type: "object",
              properties: Object.fromEntries(Array.from({ length: sentences }, (_, i) => [`s${i + 1}`, { type: "string", enum: [...SENTENCE_LABELS] }])),
              required: Array.from({ length: sentences }, (_, i) => `s${i + 1}`),
              additionalProperties: false,
            },
          }
        : {}),
      cards: { type: "array", maxItems: sourceIds && sourceIds.length === 0 ? 0 : maxCards, items: card },
      insights: { type: "array", maxItems: 3, items: insight },
    },
    required: [...(sentences > 0 ? ["sentences"] : []), "cards", "insights"],
    additionalProperties: false,
  };
}

export function parseEngineReply(reply: string, known: KnownSources, maxCards: number, texts?: EngineTexts): ParsedReply {
  const data = extractJson(reply);
  if (!data || typeof data !== "object") return { ok: false, reason: "The reply was not the expected JSON." };
  const raw = data as { sentences?: unknown; cards?: unknown; insights?: unknown };
  if (!Array.isArray(raw.cards) || (raw.insights !== undefined && !Array.isArray(raw.insights))) {
    return { ok: false, reason: "The reply did not have the engine's reply structure." };
  }
  const dropped: string[] = [];
  const cards: ParsedCard[] = [];
  const focusId = texts?.focusPostId ?? null;
  const focusText = focusId ? texts?.posts.get(focusId) : undefined;
  const reading = focusText ? readLabels(raw.sentences, sentencesOf(focusText)) : null;
  if (focusText && !reading) dropped.push("a reading of the post that was incomplete");
  // Nothing done and nothing open: a remark, a mood or a quiet day. The engine says nothing.
  const nothingToSay = reading !== null && reading.did.length === 0 && reading.open.length === 0;

  for (const item of Array.isArray(raw.cards) ? raw.cards : []) {
    if (cards.length >= maxCards) {
      dropped.push("over the card limit");
      break;
    }
    if (!item || typeof item !== "object") continue;
    if (nothingToSay) {
      dropped.push("a card on a post that needs no reply");
      continue;
    }
    const card = item as Record<string, unknown>;
    const written = text(card.body, 400)?.replaceAll("!", ".") ?? null;
    const ownWords = written !== null && !isPlaceholderText(written) ? written : null;
    const forbidden = ownWords ? containsForbiddenPhrase(ownWords) : null;
    if (forbidden) {
      dropped.push(`a card with pressuring words (“${forbidden}”)`);
      continue;
    }
    if (ownWords && containsContactDetails(ownWords)) {
      dropped.push("a card repeating contact details");
      continue;
    }
    if (ownWords && texts && guessesGender(ownWords, texts.all)) {
      dropped.push("a card guessing the person's gender");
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
    // A task answers something the person left open. When the post leaves nothing open, there is no task.
    if (action && reading && reading.open.length === 0) {
      dropped.push("a task for a post that leaves nothing open");
      action = null;
    }
    // A placeholder instead of the card's text: an action with a real title still speaks for itself,
    // in the engine's own fixed words; without one there is nothing to show.
    const body = ownWords ?? (action ? bodyForAction(action) : null);
    if (!body) {
      dropped.push("a card with no text of its own");
      continue;
    }
    if (action && cards.some((c) => c.action && sameThing(c.action.title, action.title))) {
      dropped.push("a second task for the same thing");
      continue;
    }
    // A card about the new post carries how that work was done, in the person's own sentences.
    const aboutPost = sources.some((s) => s.kind === "post" && s.id === focusId);
    const method = aboutPost && reading && reading.did.length > 0 ? reading.did.join(" ") : null;
    // Without a sound reading of the post, the engine suggests instead of acting.
    const sure = confidence !== "tentative" && (!focusText || reading !== null);
    cards.push({ body, confidence, sources, action, mode: action && sure ? "act" : "suggest", method });
  }

  const insights: ParsedInsight[] = [];
  for (const item of Array.isArray(raw.insights) ? raw.insights : []) {
    if (insights.length >= 3 || !item || typeof item !== "object") break;
    const i = item as Record<string, unknown>;
    const statement = text(i.statement, 200);
    if (!statement || isPlaceholderText(statement) || containsForbiddenPhrase(statement)) continue;
    const problem = texts && guessesGender(statement, texts.all) ? "guessing the person's gender" : insightProblem(statement, texts?.all);
    if (problem) {
      dropped.push(`an insight that was ${problem}`);
      continue;
    }
    insights.push({
      statement,
      sourceKind: SOURCE_KINDS.includes(i.source_kind as SourceKind) ? (i.source_kind as SourceKind) : "post",
      confidence: CONFIDENCES.includes(i.confidence as Confidence) ? (i.confidence as Confidence) : "tentative",
    });
  }
  return { ok: true, reading, cards, insights, dropped };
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
