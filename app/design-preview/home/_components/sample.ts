// Sample data for /design-preview/home. Invented and labelled as such on the
// page; nothing here is read from or written to the app. The owner is the only
// person in this feed: other people arrive only with the City (Phase 5+).

export type PostKind = "thought" | "diary" | "album" | "music" | "video" | "project";

export type SamplePost = {
  id: string;
  kind: PostKind;
  when: string;
  body: string;
  /** Why it is in the feed (the "Why am I seeing this?" line). */
  why: string;
  /** Kind-specific detail. */
  album?: { count: number; caption: string };
  music?: { title: string; length: string };
  project?: { name: string; done: string };
  neverAnalyse?: boolean;
};

export const OWNER_POSTS: SamplePost[] = [
  {
    id: "p1",
    kind: "thought",
    when: "Today, 7:42 AM",
    body: "I keep rewriting the newsletter intro instead of finishing the sections. Maybe the intro should come last.",
    why: "Linked to your objective “Ship the first newsletter” · posted today",
  },
  {
    id: "p2",
    kind: "project",
    when: "Yesterday, 6:10 PM",
    body: "Finished the reader survey. 3 questions, kept it short.",
    why: "A finished project · part of “Ship the first newsletter”",
    project: { name: "Reader survey", done: "4 of 4 tasks done" },
  },
  {
    id: "p3",
    kind: "album",
    when: "Yesterday, 1:05 PM",
    body: "Saturday at the community garden: the new raised beds are in.",
    why: "Recent post · mentions the garden, a topic in your objectives",
    album: { count: 6, caption: "Community garden, 6 photos" },
  },
  {
    id: "p4",
    kind: "diary",
    when: "Mon, 10:30 PM",
    body: "Long day. Good conversation with M. about the launch. Tired but clearer.",
    why: "Your diary · shown to you only; the engine does not read it (set to “Never analyse”)",
    neverAnalyse: true,
  },
  {
    id: "p5",
    kind: "music",
    when: "Sun, 4:20 PM",
    body: "What I write to lately.",
    why: "Recent post",
    music: { title: "Focus loop (my recording)", length: "3:48" },
  },
];

export type Confidence = "tentative" | "fairly" | "sure";

export type SampleSuggestion = {
  id: string;
  when: string;
  body: string;
  confidence: Confidence;
  sources: { label: string; kind: string }[];
  doIt: string;
};

export const SUGGESTIONS: SampleSuggestion[] = [
  {
    id: "s1",
    when: "Today, 8:00 AM check-in",
    body:
      "Your newsletter is due Friday and two of its tasks haven’t started. Shall I prepare the research task for the Researcher, so you can review and run it tonight?",
    confidence: "sure",
    sources: [
      { label: "Objective “Ship the first newsletter” · due Fri", kind: "Objective" },
      { label: "Task “Research newsletter tools” · pending", kind: "Task" },
      { label: "Task “Plan the first issue” · pending", kind: "Task" },
    ],
    doIt: "Prepare the task",
  },
  {
    id: "s2",
    when: "Today, 8:00 AM check-in",
    body:
      "You mentioned rewriting the intro several times. Writing it last often helps. Want a small plan that drafts the sections first?",
    confidence: "tentative",
    sources: [{ label: "Your thought, today 7:42 AM", kind: "Post" }],
    doIt: "Propose a plan",
  },
];

export const CONFIDENCE: Record<Confidence, { word: string; steps: number; detail: string }> = {
  tentative: { word: "Tentative", steps: 1, detail: "a hunch from one post" },
  fairly: { word: "Fairly sure", steps: 2, detail: "seen in a few places" },
  sure: { word: "Sure", steps: 3, detail: "from your own deadlines" },
};

export type Source = { id: string; label: string; detail: string; on: boolean };

export const SOURCES: Source[] = [
  { id: "posts", label: "Posts", detail: "What you share in the feed (not diary entries)", on: true },
  { id: "thoughts", label: "Thoughts and diary", detail: "Your most private writing. Stays on this machine; local model only", on: true },
  { id: "tasks", label: "Tasks and objectives", detail: "Deadlines, status and priorities", on: true },
  { id: "runs", label: "Agent runs", detail: "What your agents did and how it went", on: true },
  { id: "activity", label: "Activity patterns", detail: "When you usually work (times of day only)", on: true },
];

export type Insight = { id: string; statement: string; origin: string; confidence: Confidence };

export const INSIGHTS: Insight[] = [
  { id: "i1", statement: "Working toward a first newsletter, due Friday", origin: "From your objectives · Dec 9", confidence: "sure" },
  { id: "i2", statement: "Prefers suggestions in the morning", origin: "From your feedback: 4 morning cards done, 3 evening ones “Not now”", confidence: "fairly" },
  { id: "i3", statement: "Finds introductions hard to finish", origin: "From one thought · today", confidence: "tentative" },
  { id: "i4", statement: "Does not want suggestions about exercise", origin: "You said so · “Not helpful: too personal”, Dec 7", confidence: "sure" },
];

/** Something the engine did on its own (autonomous tier) or by one of your rules (policy tier). */
export type SampleAction = {
  id: string;
  when: string;
  tier: "autonomous" | "policy";
  rule?: string;
  body: string;
  done: string[];
  sources: { label: string; kind: string }[];
};

export const ACTIONS: SampleAction[] = [
  {
    id: "a1",
    when: "Today, 7:44 AM",
    tier: "autonomous",
    body: "I created 3 tasks from your post about the newsletter, so the sections get written before the intro.",
    done: ["Task “Draft the events section” · Medium", "Task “Draft the garden update” · Medium", "Task “Write the intro last” · Low"],
    sources: [
      { label: "Your thought, today 7:42 AM", kind: "Post" },
      { label: "Objective “Ship the first newsletter” · due Fri", kind: "Objective" },
    ],
  },
  {
    id: "a2",
    when: "Today, 8:00 AM",
    tier: "policy",
    rule: "Run my Researcher every morning at 8 on tasks tagged research",
    body: "Your Researcher finished “Research newsletter tools”. The result is on the task.",
    done: ["Agent run · Researcher · 1,840 tokens from the engine's budget"],
    sources: [{ label: "Task “Research newsletter tools”", kind: "Task" }],
  },
];

/** A protected-tier action: it waits for the owner's explicit yes, every time. */
export const APPROVAL = {
  id: "r1",
  when: "Today, 8:02 AM",
  body: "The local model struggled with the 40-page survey export. A cloud model would summarise it better.",
  wants: "Send the survey export (40 pages, no names or emails) to Anthropic Claude to summarise it.",
  leaves: "The survey text leaves this machine and goes to the cloud provider you set up in Settings.",
  sources: [{ label: "Project “Reader survey”", kind: "Project" }],
};

export const POLICIES = [
  { id: "r-1", rule: "Run my Researcher every morning at 8 on tasks tagged research", limit: "At most 3 runs a day", on: true },
  { id: "r-2", rule: "Turn posts that mention a deadline into a task on the right objective", limit: "At most 5 tasks a day", on: false },
];
