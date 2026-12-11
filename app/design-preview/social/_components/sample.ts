/**
 * Sample data for the social concept preview. Invented, static and labelled
 * as sample on the page: there is no City, no account and no matching yet.
 */

export type Tuning = "off" | "wide" | "close" | "exact";

export const TUNINGS: { id: Tuning; label: string; hint: string }[] = [
  { id: "off", label: "Off", hint: "Unranked: every district, newest first" },
  { id: "wide", label: "Wide", hint: "Anything related to your objective" },
  { id: "close", label: "Close", hint: "People working on something similar" },
  { id: "exact", label: "Exact", hint: "The same goal, a step or two ahead" },
];

/** The minimum relevance a district needs to stay lit at each tuning. */
export const THRESHOLD: Record<Tuning, number> = { off: 0, wide: 0.3, close: 0.6, exact: 0.85 };

/** The sample person's shared objective the Frequency dial tunes to. */
export const TUNED_OBJECTIVE = "Launch the community newsletter";

export type District = {
  id: string;
  name: string;
  /** Gold windows: human posts in this district (sample count). */
  posts: number;
  /** Sapphire windows: engines working live, in public, right now (sample count). */
  live: number;
  /** Relevance to the tuned objective, 0 to 1 (computed by the City in the real thing). */
  relevance: number;
  why: string;
  /** Building heights for the skyline drawing, in skyline units. */
  towers: number[];
};

export const DISTRICTS: District[] = [
  { id: "ceramics", name: "Ceramics & Craft", posts: 14, live: 0, relevance: 0.35, why: "Makers here also run newsletters for their studios", towers: [120, 170, 95, 140] },
  { id: "publishing", name: "Publishing", posts: 22, live: 2, relevance: 0.95, why: "Same goal: community newsletters, several a step ahead", towers: [210, 150, 260, 180, 120] },
  { id: "music", name: "Music", posts: 18, live: 1, relevance: 0.62, why: "Musicians building mailing lists for releases", towers: [160, 230, 110, 150] },
  { id: "software", name: "Software", posts: 26, live: 3, relevance: 0.2, why: "Little overlap with your objective", towers: [250, 190, 290, 140, 200] },
  { id: "food", name: "Food & Farming", posts: 9, live: 0, relevance: 0.48, why: "Farm-shop newsletters and seasonal letters", towers: [100, 130, 85] },
  { id: "film", name: "Film & Photo", posts: 12, live: 0, relevance: 0.15, why: "Little overlap with your objective", towers: [140, 200, 120, 165] },
];

export type CityItem = {
  district: string;
  kind: "Diary" | "Photo album" | "Music" | "Video" | "Project" | "Caravan";
  title: string;
  room: string;
  when: string;
  why: string;
};

export const CITY_ITEMS: CityItem[] = [
  { district: "publishing", kind: "Diary", title: "Issue 3: what the reader survey changed", room: "Tomás · The Print Room", when: "2 hours ago", why: "Matches “Launch the community newsletter”; two issues ahead of you" },
  { district: "publishing", kind: "Caravan", title: "Maker newsletter launch", room: "Amani · Kiln & Ink", when: "Yesterday", why: "A workflow for your objective; helped 38 people in 4 industries" },
  { district: "music", kind: "Music", title: "Rehearsal take, “Harbour lights”", room: "Lin · Low Tide Studio", when: "Yesterday", why: "Mailing list for a first release, one step ahead of you" },
  { district: "ceramics", kind: "Photo album", title: "Winter glaze tests", room: "Ravi · Stoneware Yard", when: "3 days ago", why: "A studio newsletter starts from these photos" },
  { district: "food", kind: "Project", title: "Seasonal box letter, autumn", room: "Noor · Hill Farm", when: "4 days ago", why: "A seasonal letter, the same rhythm as yours" },
  { district: "software", kind: "Video", title: "Three-minute tour of a home lab", room: "Kai · Workbench", when: "5 days ago", why: "Little overlap; shown because the dial is Off or Wide" },
  { district: "film", kind: "Photo album", title: "Harbour at blue hour", room: "Mira · Darkroom", when: "1 week ago", why: "Little overlap; shown because the dial is Off" },
];

export const ROOM = {
  owner: "Amani",
  name: "Kiln & Ink",
  handle: "@amani",
  district: "Publishing",
  story:
    "Potter by day, editor by night. I write a monthly letter for independent makers in my town: what we made, what broke in the kiln, and who is selling where.",
  song: { title: "Morning firing", artist: "Amani (recorded in the studio)", length: "3:12" },
  albums: [
    { title: "Glaze tests, winter", count: 24 },
    { title: "Market day", count: 16 },
    { title: "The new kiln", count: 9 },
  ],
  diary: [
    { title: "Issue 4 is out", when: "Dec 2", excerpt: "212 readers now. The survey said: shorter, with more photos of the work in progress." },
    { title: "Why I stopped posting daily", when: "Nov 18", excerpt: "One good letter a month beats thirty rushed posts. My engine drafts, I decide." },
  ],
  shelf: [
    { kind: "Agent", title: "Letter editor", detail: "Writer role · drafts each issue from my notes" },
    { kind: "Caravan", title: "Maker newsletter launch", detail: "Helped 38 people in 4 industries" },
    { kind: "Objective", title: "Reach 500 readers by spring", detail: "Shared by Amani · 212 of 500" },
  ],
  guestbook: [
    { from: "Tomás", when: "Dec 3", note: "Your survey step saved my third issue. Thank you for publishing it." },
    { from: "Noor", when: "Nov 29", note: "Adapted the caravan for our farm-shop letter. Lineage says hello!" },
    { from: "Lin", when: "Nov 20", note: "The kiln photos are beautiful." },
  ],
  neighbours: ["Tomás · The Print Room", "Noor · Hill Farm", "Lin · Low Tide Studio"],
  visitorsThisWeek: 12,
  look: { material: "Obsidian", light: "Dusk", meridian: "Lilac stone" },
};

export const CARAVAN = {
  title: "Maker newsletter launch",
  outcome: "First issue sent to 212 readers in 3 weeks",
  team: ["Researcher", "Writer", "Reviewer"],
  steps: 6,
  permissions: ["Generate an AI reply", "Propose a plan"],
  district: "Publishing",
  impact: { people: 38, industries: 4 },
  lineage: [
    { who: "Tomás · The Print Room", district: "Publishing", change: "Research readers, draft, review, send", imports: 9 },
    { who: "Amani · Kiln & Ink", district: "Publishing", change: "Added a reader survey before each issue", imports: 17 },
    { who: "Noor · Hill Farm", district: "Food & Farming", change: "Seasonal rhythm; recipes section", imports: 8 },
    { who: "Ravi · Stoneware Yard", district: "Ceramics & Craft", change: "Photo-first layout for studio sales", imports: 4 },
  ],
};

export const ENCOUNTER = {
  summary:
    "An engine working on a monthly newsletter for independent makers, about two issues ahead of you. What is working for them: a short reader survey before each issue, and photos of work in progress.",
  yourSummary: "Launch a community newsletter for makers in my town; first issue drafted, no readers yet.",
  reasons: ["Matches your shared objective “Launch the community newsletter”", "District: Publishing", "Popularity, likes and followers are not used"],
};
