import { MAX_SENTENCES, SENTENCE_LABELS, CONFIDENCES, keyWords, NOT_DONE_YET, sentencesOf, shareOfWordsIn, type SentenceLabel } from "./engine";

/**
 * How the engine reacts to a new post, in three steps (docs/social/feed.md, "The core"):
 *
 *   1. the model only READS: one label for every sentence, and what the post is about;
 *   2. code DECIDES: whether to speak, about which sentence, and whether a task is allowed;
 *   3. the model only WRITES one short reply about that sentence.
 *
 * A small model asked to read, decide and write at once took the easy way out: it read a post
 * correctly and then said nothing. Here silence is code's choice, never the writer's.
 * Everything from the model is untrusted: the reply still passes parseEngineReply.
 */

export const POST_ABOUT = ["finished_work", "plan", "problem", "everyday", "opinion"] as const;
export type PostAbout = (typeof POST_ABOUT)[number];

/** Fewer words than this ("Tired today. Tomorrow maybe.") is too little to answer. */
export const MIN_WORDS = 6;

export type Reading = { labels: SentenceLabel[]; about: PostAbout };

export type ReplyPlan =
  | { speak: false; why: string }
  | {
      speak: true;
      /** "task": a next step for something open. "note": what made finished work go well. */
      mode: "task" | "note";
      /** The sentence the reply is about, counted from 0. */
      target: number;
      /** The labels after code's corrections; a method is only kept for finished work. */
      labels: SentenceLabel[];
    };

/** Something that keeps going wrong is open, whatever the model called it; so is a plan (NOT_DONE_YET). */
const STUCK = /\b(still|keeps?|cannot|can[’']t|haven[’']t|not working|doesn[’']t work|ran out of)\b/i;
/** The person named this one as the thing to do: the clearest wording first. */
const NAMED_STEP = [/\b(next step|haven[’']t started|not started|still not)\b/i, /\b(first i|next time|need to|i[’']ll)\b/i];

/** The reading, checked: a real label for every sentence and a real subject, or null. */
export function parseReading(reply: string, sentenceCount: number): Reading | null {
  const raw = jsonObject(reply);
  if (!raw || sentenceCount === 0 || !POST_ABOUT.includes(raw.about as PostAbout)) return null;
  const given = raw.sentences;
  if (!given || typeof given !== "object" || Array.isArray(given)) return null;
  const labels = Array.from({ length: sentenceCount }, (_, i) => (given as Record<string, unknown>)[`s${i + 1}`]);
  if (!labels.every((l) => SENTENCE_LABELS.includes(l as SentenceLabel))) return null;
  return { labels: labels as SentenceLabel[], about: raw.about as PostAbout };
}

/** Step 2. No model here: the same reading always gives the same decision. */
export function decideReply(post: { kind: string; body: string }, reading: Reading): ReplyPlan {
  const { about } = reading;
  if ((post.body.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) ?? []).length < MIN_WORDS) return { speak: false, why: "too short to answer" };
  if (about === "everyday" || about === "opinion") return { speak: false, why: about === "opinion" ? "an opinion" : "an ordinary day" };
  // A diary entry is the person's own space: only a plan or a problem in it gets a reply.
  if (post.kind === "diary" && about === "finished_work") return { speak: false, why: "a diary entry" };

  const sentences = sentencesOf(post.body);
  const labels = reading.labels.map((label, i): SentenceLabel => (label === "did" && (NOT_DONE_YET.test(sentences[i]) || STUCK.test(sentences[i])) ? "open" : label));
  // How something was done is only a method when the work is finished, not when it is a plan or a problem.
  if (about !== "finished_work") labels.forEach((label, i) => { if (label === "did") labels[i] = "other"; });
  // A plan or a problem always has something open, even when the model marked no sentence.
  if (about !== "finished_work" && !labels.includes("open")) labels[0] = "open";

  const open = labels.flatMap((label, i) => (label === "open" ? [i] : []));
  if (open.length > 0) {
    const named = NAMED_STEP.map((words) => open.find((i) => words.test(sentences[i]))).find((i) => i !== undefined);
    return { speak: true, mode: "task", target: named ?? (about === "problem" ? open[0] : open[open.length - 1]), labels };
  }
  const did = labels.flatMap((label, i) => (label === "did" ? [i] : []));
  if (did.length === 0) return { speak: false, why: "nothing done and nothing open" };
  // The sentence that says the most about how it was done.
  const richest = did.reduce((best, i) => (keyWords(sentences[i]).length > keyWords(sentences[best]).length ? i : best), did[0]);
  return { speak: true, mode: "note", target: richest, labels };
}

export function readingSchema(sentenceCount: number): Record<string, unknown> {
  const keys = Array.from({ length: Math.min(sentenceCount, MAX_SENTENCES) }, (_, i) => `s${i + 1}`);
  return {
    type: "object",
    // Sentence by sentence first, so the whole post has been read before it is named.
    properties: {
      sentences: {
        type: "object",
        properties: Object.fromEntries(keys.map((k) => [k, { type: "string", enum: [...SENTENCE_LABELS] }])),
        required: keys,
        additionalProperties: false,
      },
      about: { type: "string", enum: [...POST_ABOUT] },
    },
    required: ["sentences", "about"],
    additionalProperties: false,
  };
}

export function writingSchema(mode: "task" | "note"): Record<string, unknown> {
  const task = mode === "task" ? { title: { type: "string", minLength: 3, maxLength: 120 }, description: { type: "string", minLength: 3, maxLength: 400 } } : {};
  return {
    type: "object",
    properties: {
      body: { type: "string", minLength: 10, maxLength: 400 },
      ...task,
      confidence: { type: "string", enum: [...CONFIDENCES] },
      facts: { type: "array", maxItems: 2, items: { type: "string", minLength: 5, maxLength: 200 } },
    },
    required: ["body", ...Object.keys(task), "confidence", "facts"],
    additionalProperties: false,
  };
}

/**
 * The written reply as the JSON parseEngineReply checks, or null when it is unusable. Code, not the
 * model, adds the source, the labels and the only possible action, so a fooled model can't ask for
 * anything else; a reply with other fields, or about something the post never mentions, is refused.
 */
export function replyFromWriting(reply: string, plan: Extract<ReplyPlan, { speak: true }>, post: { id: string; body: string }): string | null {
  const raw = jsonObject(reply);
  if (!raw || typeof raw.body !== "string") return null;
  const allowed = ["body", "confidence", "facts", ...(plan.mode === "task" ? ["title", "description"] : [])];
  if (Object.keys(raw).some((key) => !allowed.includes(key))) return null;
  if (plan.mode === "task" && typeof raw.title !== "string") return null;
  if (shareOfWordsIn(`${raw.body} ${plan.mode === "task" ? raw.title : ""}`, post.body) === 0) return null;
  const facts = Array.isArray(raw.facts) ? raw.facts : [];
  return JSON.stringify({
    sentences: Object.fromEntries(plan.labels.map((label, i) => [`s${i + 1}`, label])),
    cards: [
      {
        body: raw.body,
        confidence: raw.confidence,
        sources: [{ kind: "post", id: post.id }],
        ...(plan.mode === "task" ? { action: { kind: "create_task", title: raw.title, description: raw.description } } : {}),
      },
    ],
    insights: facts.slice(0, 2).map((statement) => ({ statement, source_kind: "post", confidence: "sure" })),
  });
}

function jsonObject(reply: string): Record<string, unknown> | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value: unknown = JSON.parse(reply.slice(start, end + 1));
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
