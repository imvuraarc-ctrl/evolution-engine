/**
 * Care before workflow (docs/social/feed.md §D, CLAUDE.md §4b).
 *
 * A deterministic phrase screen runs on this machine when a post is saved,
 * before any model sees it. A post it flags is never workflow data: no
 * insights, check-ins, reactions, autonomous actions or policies use it, and
 * Home shows the care card instead. The model can only add care, never
 * remove it. Nothing about it leaves the machine.
 *
 * The list leans towards false alarms on purpose: a mistaken care card is a
 * gentle note the owner can dismiss; a missed one is not acceptable.
 */

const PHRASES: readonly string[] = [
  "kill myself",
  "killing myself",
  "end my life",
  "ending my life",
  "take my own life",
  "taking my own life",
  "want to die",
  "wanna die",
  "wish i was dead",
  "wish i were dead",
  "better off dead",
  "better off without me",
  "no reason to live",
  "nothing to live for",
  "don't want to live",
  "dont want to live",
  "don't want to be alive",
  "don't want to be here anymore",
  "can't go on",
  "cant go on",
  "cannot go on",
  "suicide",
  "suicidal",
  "self harm",
  "self-harm",
  "selfharm",
  "hurt myself",
  "hurting myself",
  "cut myself",
  "cutting myself",
  "overdose",
  "end it all",
  "give up on life",
];

/** Lower case, straight apostrophes, single spaces. */
export function normaliseForScreen(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/\s+/g, " ");
}

/** True when the words suggest the person may be in distress. */
export function suggestsDistress(text: string): boolean {
  const words = normaliseForScreen(text);
  return PHRASES.some((phrase) => words.includes(phrase));
}

/** US resources shown on the care card. Re-check before launch (sources in docs/social/feed.md §D). */
export const CARE_RESOURCES = [
  {
    name: "988 Suicide & Crisis Lifeline",
    how: "Call or text 988, or chat at 988lifeline.org.",
    more: "En español: press 2, or text AYUDA to 988. Veterans: dial 988, then press 1, or text 838255.",
  },
  { name: "Crisis Text Line", how: "Text HOME to 741741.", more: null },
  { name: "If you are in immediate danger", how: "Call 911.", more: null },
] as const;
