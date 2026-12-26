/**
 * Sample people and posts for the City flyover (/design-preview/city). Invented, static and labelled as sample
 * on the page. One lit window is one post in this list, so the drawing never shows more than is here.
 */
import { DISTRICTS as SOCIAL } from "../../social/_components/sample";

export type Post = { title: string; route?: string[] };
export type Room = { id: string; name: string; handle: string; about: string; posts: Post[]; /** An engine at work in public right now. */ live?: boolean };
export type Street = { id: string; name: string; rooms: Room[] };
export type District = { id: string; name: string; relevance: number; why: string; streets: Street[] };

const room = (id: string, name: string, about: string, titles: string[], extra: { live?: boolean; route?: string[] } = {}): Room => ({
  id,
  name,
  handle: id.replaceAll("-", "_"),
  about,
  posts: titles.map((title, i) => (i === 0 && extra.route ? { title, route: extra.route } : { title })),
  live: extra.live,
});

const STREETS: Record<string, Street[]> = {
  ceramics: [
    { id: "kiln-row", name: "Kiln Row", rooms: [
      room("stoneware-yard", "Stoneware Yard", "Pots for daily use, fired twice a month.", ["Winter glaze tests, 24 tiles", "What cracked in the last firing", "A cheaper way to store clay"], { route: ["Weigh every glaze to the gram", "Dip three tiles of each", "Fire one at each shelf height", "Photograph them in the same light"] }),
      room("low-wheel", "The Low Wheel", "Learning to throw at 52.", ["Ten bowls, two survivors"]),
      room("ash-and-salt", "Ash & Salt", "Wood firing with four friends.", ["Stacking the kiln for even heat", "Our firing rota"]),
    ] },
    { id: "bench-street", name: "Bench Street", rooms: [
      room("thread-count", "Thread Count", "Hand-bound notebooks.", ["Six notebooks in one evening", "Waxed thread, compared"]),
      room("offcuts", "Offcuts", "Small furniture from scrap oak.", ["A stool from one plank", "Sharpening without a jig", "Finishing with oil"]),
      room("blue-loom", "Blue Loom", "Weaving, mostly blankets.", ["First twill sample"]),
    ] },
  ],
  publishing: [
    { id: "press-lane", name: "Press Lane", rooms: [
      room("print-room", "The Print Room", "A town letter, printed and posted.", ["Issue 3: what the reader survey changed", "Folding 200 letters by hand", "How we chose the paper"], { route: ["Ask readers three short questions", "Cut whatever nobody mentioned", "Lead with the most asked-for section", "Print twenty and test before the full run"] }),
      room("kiln-and-ink", "Kiln & Ink", "Potter by day, editor by night.", ["Issue 4 is out", "Why I stopped posting daily"], { live: true }),
      room("second-draft", "Second Draft", "Essays about repair.", ["Cutting an essay in half"]),
    ] },
    { id: "margin-street", name: "Margin Street", rooms: [
      room("field-notes", "Field Notes", "A birdwatching letter.", ["Counting swifts with neighbours", "Maps readers can print"]),
      room("the-index", "The Index", "I build indexes for small presses.", ["An index in two days"]),
      room("night-post", "Night Post", "Short stories by email.", ["Story 12", "Sending at the right hour", "Reader letters, answered"], { live: true }),
    ] },
  ],
  music: [
    { id: "harbour-steps", name: "Harbour Steps", rooms: [
      room("low-tide-studio", "Low Tide Studio", "Songs recorded by the water.", ["Rehearsal take, “Harbour lights”", "Quieting a noisy room", "A chorus that finally works"], { route: ["Hang two blankets behind the singer", "Turn the fridge off", "Record at night", "Leave ten seconds of silence to clean from"] }),
      room("four-strings", "Four Strings", "Bass, every day, badly then better.", ["A month of scales"]),
      room("parish-choir", "Parish Choir", "Thirty voices, one piano.", ["Three parts for new singers", "Our Tuesday warm-up"]),
    ] },
    { id: "tape-street", name: "Tape Street", rooms: [
      room("loop-shed", "Loop Shed", "Beats from kitchen sounds.", ["Kettle, drum, repeat", "Sampling my own voice"], { live: true }),
      room("old-reeds", "Old Reeds", "Repairing clarinets.", ["Replacing a pad"]),
      room("first-set", "First Set", "Learning to play live.", ["What I packed", "Eleven people came"]),
    ] },
  ],
  software: [
    { id: "socket-street", name: "Socket Street", rooms: [
      room("workbench", "Workbench", "A home lab in a cupboard.", ["Three-minute tour of the lab", "Labelling every cable"], { live: true }),
      room("small-tools", "Small Tools", "Tiny programs for one job each.", ["A timer that only times", "Deleting half my code", "Tests I trust"], { route: ["Write down the one job", "Remove every option nobody used", "Test the job, not the code"] }),
      room("night-build", "Night Build", "Games made after bedtime.", ["Level 2 is playable"]),
    ] },
    { id: "compile-court", name: "Compile Court", rooms: [
      room("plain-text", "Plain Text", "Notes on writing docs.", ["A readme people finish", "Screens or words?"]),
      room("second-screen", "Second Screen", "Accessible web pages.", ["Trying my site with no mouse"], { live: true }),
      room("backup-plan", "Backup Plan", "Never losing a file again.", ["Restoring, not just saving", "My three copies"]),
    ] },
  ],
  food: [
    { id: "orchard-walk", name: "Orchard Walk", rooms: [
      room("hill-farm", "Hill Farm", "Vegetable boxes for forty homes.", ["Seasonal box letter, autumn", "Rain, and what it moved"], { route: ["List what is ready this week", "Pick one recipe that uses three of them", "Say honestly what failed", "Send it the night before delivery"] }),
      room("slow-loaf", "Slow Loaf", "Bread with four ingredients.", ["A loaf that rose"]),
      room("hen-house", "Hen House", "Twelve hens and a notebook.", ["Winter light and eggs"]),
    ] },
    { id: "market-street", name: "Market Street", rooms: [
      room("jar-shelf", "Jar Shelf", "Pickles and preserves.", ["Labelling by date, not name", "Green tomatoes, solved"]),
      room("seed-swap", "Seed Swap", "Trading seeds by post.", ["Drying beans"]),
      room("one-pot", "One Pot", "Dinner for six on one burner.", ["Lentils, five ways", "Feeding a team"]),
    ] },
  ],
  film: [
    { id: "shutter-lane", name: "Shutter Lane", rooms: [
      room("darkroom", "Darkroom", "Black and white, developed at home.", ["Harbour at blue hour", "Mixing developer safely"]),
      room("kitchen-films", "Kitchen Films", "Short films with my family.", ["Three shots, one story", "Lighting with a lamp"], { route: ["Choose one room", "Write three shots", "Move the lamp, not the camera", "Cut to under a minute"] }),
      room("paper-frames", "Paper Frames", "Stop-motion with card.", ["Twelve frames a second"]),
    ] },
    { id: "reel-street", name: "Reel Street", rooms: [
      room("long-take", "Long Take", "Documenting my street.", ["Asking to film a neighbour"]),
      room("sound-cut", "Sound Cut", "Editing by ear.", ["Cutting on the breath", "Silence as a cut"]),
      room("contact-sheet", "Contact Sheet", "Choosing one photo from fifty.", ["The one I kept"]),
    ] },
  ],
};

export const DISTRICTS: District[] = SOCIAL.map(({ id, name, relevance, why }) => ({ id, name, relevance, why, streets: STREETS[id] }));

export const YOUR_POST: Post = { title: "Issue 1 is out" };
export const postCount = (rooms: Room[]) => rooms.reduce((n, r) => n + r.posts.length, 0);
