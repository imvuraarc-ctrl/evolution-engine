/**
 * What the engine learns from (docs/social/feed.md, "The core", step 2): the
 * owner's answers to its cards, what they took back, and what got finished.
 * Every lesson comes from something that really happened; nothing is inferred.
 * The model reads the lessons as text, and code enforces the two that matter
 * most: never offer a settled step again, and suggest first after a run of
 * things that were taken back.
 */

export type LessonVerdict = "helped" | "finished" | "not_now" | "not_helpful" | "undone";

export type Lesson = {
  id: string;
  verdict: LessonVerdict;
  reason: "wrong" | "timing" | "too_personal" | null;
  /** The card's words, or the title of what the engine created. */
  text: string;
  /** The task or objective it was about, when there was one. */
  title: string | null;
  at: string;
};

/** How long a step the owner took back or found unhelpful stays off the table. */
export const UNWANTED_DAYS = 60;
/** How long a finished step is not offered again. Short, because some work comes back every week. */
export const FINISHED_DAYS = 6;
/** This many of its own creations taken back in a row, and the engine suggests first. */
export const STEP_BACK_AFTER = 3;

const SMALL_WORDS = new Set(["a", "an", "the", "to", "of", "for", "in", "on", "at", "my", "your", "with", "and", "this", "that"]);

function wordsOf(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w && !SMALL_WORDS.has(w)),
  );
}

/** The same step in the same or nearly the same words. One different word out of a few makes it a different step. */
export function sameStep(a: string, b: string): boolean {
  const x = wordsOf(a);
  const y = wordsOf(b);
  if (x.size === 0 || y.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (x.size + y.size - shared) >= 0.8;
}

const REASON_WORDS = { wrong: "it was wrong", timing: "bad timing", too_personal: "too personal" } as const;

/** The lessons as short lines for the model, newest first. */
export function learningLines(lessons: readonly Lesson[]): { worked: string[]; unwanted: string[] } {
  const newest = [...lessons].sort((a, b) => b.at.localeCompare(a.at));
  // Chosen first and taken back later: the last word counts.
  const takenBack = newest.filter((l) => l.verdict === "undone" && l.title);
  const reversed = (l: Lesson) => l.verdict === "helped" && l.title !== null && takenBack.some((u) => u.at >= l.at && sameStep(u.title!, l.title!));
  const worked = newest
    .filter((l) => (l.verdict === "helped" || l.verdict === "finished") && !reversed(l))
    .slice(0, 5)
    .map((l) => (l.verdict === "finished" ? `They finished: “${l.text}”` : `They said yes to: “${l.text}”`));
  const unwanted = newest
    .filter((l) => l.verdict === "not_helpful" || l.verdict === "undone" || l.verdict === "not_now")
    .slice(0, 6)
    .map((l) =>
      l.verdict === "undone" ? `They took back: “${l.text}”` : l.verdict === "not_now" ? `Not now: “${l.text}”` : `Not helpful${l.reason ? ` (${REASON_WORDS[l.reason]})` : ""}: “${l.text}”`,
    );
  return { worked, unwanted };
}

export type CreationOutcome = { good: boolean; at: string };

/**
 * After three of its own creations in a row were taken back, the engine
 * suggests instead of creating, until the owner says yes to one or finishes one.
 */
export function suggestsFirst(outcomes: readonly CreationOutcome[]): boolean {
  const newest = [...outcomes].sort((a, b) => b.at.localeCompare(a.at)).slice(0, STEP_BACK_AFTER);
  return newest.length === STEP_BACK_AFTER && newest.every((o) => !o.good);
}
