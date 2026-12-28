/**
 * Building a place (docs/social/phase-6-plan.md §3a), as plain rules with no drawing, so they can be tested.
 * Every piece is free from the start: there is nothing to earn, buy or lose.
 */

// ---------------------------------------------------------------------------
// The building everybody sees from the air.

export const STONES = {
  graphite: { label: "Graphite", front: "#33363d", side: "#1b1d22", top: "#454952" },
  ivory: { label: "Ivory", front: "#b8b1a2", side: "#6f6a60", top: "#d3ccbd" },
  sand: { label: "Sand", front: "#8d8370", side: "#524b3f", top: "#a99e88" },
  earth: { label: "Earth", front: "#6b5548", side: "#3b2f28", top: "#846b5c" },
  moss: { label: "Moss", front: "#56604f", side: "#2f362c", top: "#6d7864" },
} as const;
export const ROOFS = { flat: "Flat", gable: "Gable", steps: "Terraces", vault: "Vault" } as const;
export const DOORS = { plain: "Plain", arch: "Arch", double: "Double" } as const;
export const WINDOWS = { square: "Square", tall: "Tall", arched: "Arched", round: "Round" } as const;
export const EXTRAS = { lamps: "Lamps", planters: "Planters", awning: "Awning", garden: "Roof garden" } as const;

export type Extra = keyof typeof EXTRAS;
export type House = { stone: keyof typeof STONES; roof: keyof typeof ROOFS; door: keyof typeof DOORS; window: keyof typeof WINDOWS; extras: Extra[] };

export const FIRST_HOUSE: House = { stone: "graphite", roof: "flat", door: "plain", window: "square", extras: [] };

/** Why an extra doesn't fit right now, or null. */
export const extraProblem = (house: House, extra: Extra): string | null => (extra === "garden" && (house.roof === "gable" || house.roof === "vault") ? "A roof garden needs a flat roof or terraces." : null);

/** What is really shown: a garden waits, still chosen, until the roof can hold it. */
export const shownExtras = (house: House): Extra[] => house.extras.filter((e) => extraProblem(house, e) === null);

// ---------------------------------------------------------------------------
// The Room inside: pieces on a grid.

export const COLUMNS = 6;
export const ROWS = 6;

export const PIECES = {
  story: { label: "Story wall", about: "Who you are and what you do", w: 3, h: 2 },
  posts: { label: "Posts", about: "What you’ve published", w: 3, h: 3 },
  bench: { label: "Workbench", about: "What you’re making now", w: 3, h: 2 },
  shelf: { label: "Shelf", about: "What you’ve finished", w: 3, h: 1 },
  door: { label: "Notes on the door", about: "Notes from visitors", w: 2, h: 2 },
  plant: { label: "Plant", about: "Only for the look", w: 1, h: 1 },
  lamp: { label: "Lamp", about: "Only for the look", w: 1, h: 1 },
} as const;
/** The walls of a Room: all dark enough for the pieces' own words to stay readable in front of them. */
export const WALLS = {
  graphite: { label: "Graphite", wall: "#2a2d34", floor: "#17191d", trim: "#454952" },
  earth: { label: "Earth", wall: "#3a2f28", floor: "#1f1915", trim: "#6b5548" },
  moss: { label: "Moss", wall: "#2d3429", floor: "#181c16", trim: "#56604f" },
} as const;
export type RoomPlan = { layout: Layout; wall: keyof typeof WALLS };
/** The bottom rows are the floor. */
export const FLOOR_ROWS = 2;

export type PieceId = keyof typeof PIECES;
export const PIECE_IDS = Object.keys(PIECES) as PieceId[];
export type Placed = { id: PieceId; x: number; y: number };
export type Layout = Placed[];

export const FIRST_LAYOUT: Layout = [
  { id: "story", x: 0, y: 0 },
  { id: "posts", x: 3, y: 0 },
  { id: "bench", x: 0, y: 3 },
  { id: "shelf", x: 3, y: 3 },
  { id: "door", x: 4, y: 4 },
  { id: "plant", x: 3, y: 4 },
];

export const FIRST_ROOM: RoomPlan = { layout: FIRST_LAYOUT, wall: "graphite" };

const overlaps = (a: Placed, b: Placed) => a.x < b.x + PIECES[b.id].w && b.x < a.x + PIECES[a.id].w && a.y < b.y + PIECES[b.id].h && b.y < a.y + PIECES[a.id].h;

/** A piece fits when it is inside the Room and on nobody else's space. */
export function fits(layout: Layout, piece: Placed): boolean {
  const { w, h } = PIECES[piece.id];
  return piece.x >= 0 && piece.y >= 0 && piece.x + w <= COLUMNS && piece.y + h <= ROWS && !layout.some((other) => other.id !== piece.id && overlaps(piece, other));
}

/** Moves or places a piece; null when it doesn't fit there. */
export const put = (layout: Layout, piece: Placed): Layout | null => (fits(layout, piece) ? [...layout.filter((p) => p.id !== piece.id), piece] : null);

/** The first free spot for a piece from the tray, reading order; null when the Room is full. */
export function firstSpot(layout: Layout, id: PieceId): Placed | null {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLUMNS; x++) if (fits(layout, { id, x, y })) return { id, x, y };
  return null;
}

/** One step in a direction, over anything in the way: the next spot along that line where it fits, or null. */
export function step(layout: Layout, id: PieceId, dx: number, dy: number): Placed | null {
  const from = layout.find((p) => p.id === id);
  if (!from) return null;
  for (let n = 1; n < Math.max(COLUMNS, ROWS); n++) {
    const to = { id, x: from.x + dx * n, y: from.y + dy * n };
    if (fits(layout, to)) return to;
  }
  return null;
}

/** The order a phone or a screen reader meets the pieces: top to bottom, left to right. */
export const readingOrder = (layout: Layout): Layout => [...layout].sort((a, b) => a.y - b.y || a.x - b.x);

// ---------------------------------------------------------------------------
// Undo for everything.

export type History<T> = { past: T[]; now: T; future: T[] };
export const begin = <T>(now: T): History<T> => ({ past: [], now, future: [] });
export const change = <T>(h: History<T>, next: T): History<T> => (JSON.stringify(next) === JSON.stringify(h.now) ? h : { past: [...h.past, h.now].slice(-100), now: next, future: [] });
export const undo = <T>(h: History<T>): History<T> => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h);
export const redo = <T>(h: History<T>): History<T> => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h);

// ---------------------------------------------------------------------------
// Making something from a route (§3b, 3c).

export type Recipe = { title: string; from: string; makes: string; needs: string[]; steps: string[]; wentWrong: string };
export type Project = { title: string; steps: { text: string; done: boolean; from: string | null }[]; grewFrom: string[]; finished: boolean };

export const RECIPES: Recipe[] = [
  { title: "A letter people read", from: "The Print Room", makes: "One printed newsletter", needs: ["Three questions for readers", "A printer", "One evening"], steps: ["Ask readers three short questions", "Cut whatever nobody mentioned", "Lead with the most asked-for section", "Print twenty and test before the full run"], wentWrong: "The first paper was so thin the ink showed through." },
  { title: "Six notebooks in one evening", from: "Thread Count", makes: "Six hand-bound notebooks", needs: ["Paper and card", "Waxed thread", "A needle"], steps: ["Cut every page first", "Wax the thread before sewing", "Sew all six, then glue all six"], wentWrong: "Gluing one at a time doubled the work." },
];

export const startProject = (recipe: Recipe): Project => ({ title: recipe.title, steps: recipe.steps.map((text) => ({ text, done: false, from: recipe.from })), grewFrom: [recipe.from], finished: false });

/** Brings a second route's steps into the same project. Taking the same one twice changes nothing. */
export const combine = (project: Project, recipe: Recipe): Project =>
  project.grewFrom.includes(recipe.from) ? project : { ...project, steps: [...project.steps, ...startProject(recipe).steps], grewFrom: [...project.grewFrom, recipe.from] };

/** Your own words make the step yours; where the project grew from always stays. */
export const editStep = (project: Project, index: number, text: string): Project => ({ ...project, steps: project.steps.map((s, i) => (i === index ? { ...s, text, from: s.text === text ? s.from : null } : s)) });

export const readyToFinish = (project: Project): boolean => project.steps.length > 0 && project.steps.every((s) => s.done && s.text.trim().length > 0);
