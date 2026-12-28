"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { begin, change, COLUMNS, FIRST_ROOM, firstSpot, fits, FLOOR_ROWS, PIECE_IDS, PIECES, put, readingOrder, redo, ROWS, step, undo, WALLS, type PieceId, type Placed, type RoomPlan } from "./house";
import { card, Choice, quiet, secondary, UndoRow } from "./parts";

const WOOD = { top: "#a08a6c", edge: "#6d5a43" };

/** Sample words, so a Room can be judged with something in it. */
function Contents({ id }: { id: PieceId }) {
  const text = "text-dna-xs leading-snug text-dna-titanium";
  switch (id) {
    case "story": return <p className="font-dna-serif text-dna-md leading-snug text-dna-ink">I bind books by hand and write down what works.</p>;
    case "posts": return <ul className={cn(text, "flex flex-col gap-1.5")}>{["Six notebooks in one evening", "Waxed thread, compared"].map((t) => <li key={t} className="border-r-[1.5px] border-r-dna-gold bg-dna-overlay px-2 py-1.5 text-dna-ink">{t}</li>)}</ul>;
    case "bench": return <p className={text}>Making: a letter for the street. Two of four steps done.</p>;
    case "shelf": return <p className={text}>Six notebooks · A folding stool</p>;
    case "door": return <p className={text}>“Which thread do you use?”</p>;
    case "plant": return <svg viewBox="0 0 40 60" aria-hidden="true" className="h-full w-full"><path d="M20 42V14M20 28C10 28 6 21 6 12c9 0 14 6 14 16Zm0 6c10 0 14-7 14-16-9 0-14 6-14 16Z" fill="#7d8a70" stroke="#56604f" strokeWidth="1.5" /><path d="M11 42h18l-3 17H14Z" fill="#8d8370" /><path d="M9 40h22v4H9Z" fill="#a99e88" /></svg>;
    case "lamp": return <svg viewBox="0 0 40 60" aria-hidden="true" className="h-full w-full"><path d="M20 20v36" stroke="#a7abb2" strokeWidth="2" /><path d="M9 21 14 4h12l5 17Z" fill="#ebe5d8" /><path d="M11 57h18" stroke="#a7abb2" strokeWidth="3" strokeLinecap="round" /></svg>;
  }
}

/** What each piece is made of, behind its words. */
function Furniture({ id }: { id: PieceId }) {
  const fill = "pointer-events-none absolute inset-0 size-full";
  if (id === "story") return <span aria-hidden="true" className={cn(fill, "rounded-dna-tag border-[5px] border-[#6d5a43] bg-dna-base shadow-[inset_0_0_0_1px_#a08a6c]")} />;
  if (id === "posts") return <span aria-hidden="true" className={cn(fill, "rounded-dna-tag border-2 border-dna-line-strong bg-dna-base")} />;
  if (id === "door") return <span aria-hidden="true" className={cn(fill, "rounded-t-[45%] rounded-b-none border-[4px] border-b-0 border-[#6d5a43] bg-dna-base after:absolute after:top-[60%] after:right-2 after:size-2 after:rounded-full after:bg-[#a99e88]")} />;
  if (id === "bench")
    return (
      <svg aria-hidden="true" viewBox="0 0 300 180" preserveAspectRatio="none" className={fill}>
        <path d="M18 120v60M282 120v60" stroke={WOOD.edge} strokeWidth="10" />
        <path d="M0 108h300v16H0Z" fill={WOOD.top} /><path d="M0 124h300v5H0Z" fill={WOOD.edge} />
      </svg>
    );
  if (id === "shelf")
    return (
      <svg aria-hidden="true" viewBox="0 0 300 90" preserveAspectRatio="none" className={fill}>
        {[["#8d8370", 214, 12, 44], ["#56604f", 228, 10, 38], ["#6b5548", 240, 14, 48], ["#b8b1a2", 256, 9, 40], ["#454952", 267, 13, 46]].map(([c, x, w, h]) => <rect key={x} x={x} y={74 - Number(h)} width={w} height={h} fill={String(c)} />)}
        <path d="M0 74h300v9H0Z" fill={WOOD.top} /><path d="M0 83h300v4H0Z" fill={WOOD.edge} />
      </svg>
    );
  return null;
}

/** Wall, skirting and floorboards; the light falls from the top-left. */
function RoomShell({ wall }: { wall: RoomPlan["wall"] }) {
  const tone = WALLS[wall];
  const floor = (100 * (ROWS - FLOOR_ROWS)) / ROWS;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full rounded-dna-control">
      <defs><linearGradient id="room-light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ebe5d8" stopOpacity="0.16" /><stop offset="0.7" stopColor="#ebe5d8" stopOpacity="0" /></linearGradient></defs>
      <rect width="100" height={floor} fill={tone.wall} />
      <rect width="100" height={floor} fill="url(#room-light)" />
      <rect y={floor} width="100" height={100 - floor} fill={tone.floor} />
      {[-6, 0, 6, 12, 18].flatMap((n) => [50 - n * 5, 50 + n * 5]).map((x, i) => <path key={i} d={`M${50 + (x - 50) * 0.62} ${floor}L${50 + (x - 50) * 1.3} 100`} stroke={tone.trim} strokeOpacity="0.35" strokeWidth="0.25" />)}
      <rect y={floor - 1.2} width="100" height="1.2" fill={tone.trim} />
    </svg>
  );
}

const wallNames = Object.fromEntries(Object.entries(WALLS).map(([id, w]) => [id, w.label])) as Record<RoomPlan["wall"], string>;

export function RoomTab() {
  const [history, setHistory] = useState(() => begin(FIRST_ROOM));
  const [picked, setPicked] = useState<PieceId | null>("story");
  const [said, setSaid] = useState("");
  const [ghost, setGhost] = useState<Placed | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: PieceId; dx: number; dy: number; moved: boolean } | null>(null);
  const { layout, wall } = history.now;
  const tray = PIECE_IDS.filter((id) => !layout.some((p) => p.id === id));
  const chosen = picked && layout.some((p) => p.id === picked) ? picked : null;

  const place = (piece: Placed) => {
    const next = put(layout, piece);
    if (!next) return setSaid(`No space for ${PIECES[piece.id].label} there.`);
    setHistory((h) => change(h, { ...h.now, layout: next }));
    setPicked(piece.id);
    setSaid(`${PIECES[piece.id].label}: column ${piece.x + 1}, row ${piece.y + 1}.`);
  };
  const add = (id: PieceId) => {
    const spot = firstSpot(layout, id);
    if (spot) place(spot);
    else setSaid(`No space for ${PIECES[id].label}. Put something away first.`);
  };
  const putAway = (id: PieceId) => {
    setHistory((h) => change(h, { ...h.now, layout: h.now.layout.filter((p) => p.id !== id) }));
    setPicked(null);
    setSaid(`${PIECES[id].label} is back in the tray. Nothing in it was deleted.`);
  };
  const nudge = (id: PieceId, dx: number, dy: number) => {
    const to = step(layout, id, dx, dy);
    if (to) place(to);
    else setSaid(`${PIECES[id].label} can’t go further that way.`);
  };
  const onKeyDown = (id: PieceId) => (e: KeyboardEvent) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (moves[e.key]) {
      e.preventDefault();
      nudge(id, ...moves[e.key]);
    }
  };

  /** The grid square under the pointer, allowing for where on the piece it was picked up. */
  const cell = (e: PointerEvent, held: { id: PieceId; dx: number; dy: number }): Placed => {
    const box = grid.current!.getBoundingClientRect();
    const limit = (n: number, max: number) => Math.max(0, Math.min(max, n));
    return {
      id: held.id,
      x: limit(Math.round((e.clientX - held.dx - box.left) / (box.width / COLUMNS)), COLUMNS - PIECES[held.id].w),
      y: limit(Math.round((e.clientY - held.dy - box.top) / (box.height / ROWS)), ROWS - PIECES[held.id].h),
    };
  };
  const onPointerDown = (id: PieceId) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    drag.current = { id, dx: e.clientX - box.left, dy: e.clientY - box.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setPicked(id);
  };
  const onPointerMove = (e: PointerEvent) => {
    const held = drag.current;
    if (!held) return;
    const to = cell(e, held);
    const from = layout.find((p) => p.id === held.id)!;
    if (!held.moved && to.x === from.x && to.y === from.y) return;
    held.moved = true;
    setGhost((g) => (g && g.x === to.x && g.y === to.y ? g : to));
  };
  const onPointerUp = (e: PointerEvent) => {
    const held = drag.current;
    drag.current = null;
    setGhost(null);
    if (held?.moved) place(cell(e, held));
  };
  const area = (p: Placed) => ({ gridColumn: `${p.x + 1} / span ${PIECES[p.id].w}`, gridRow: `${p.y + 1} / span ${PIECES[p.id].h}` });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <section aria-labelledby="room" className={card}>
        <h2 id="room" className="font-dna-serif text-dna-xl font-medium text-dna-ink">The Paper Room</h2>
        <p className="text-dna-sm text-dna-titanium">Drag a piece, or choose it and use the arrow keys or buttons.</p>
        <div className="relative mt-4 rounded-dna-control" style={{ backgroundColor: WALLS[wall].wall }}>
          <RoomShell wall={wall} />
          {/* The grid shows only while a piece is being moved. */}
          {ghost ? <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_right,var(--color-dna-line-strong)_1px,transparent_1px),linear-gradient(to_bottom,var(--color-dna-line-strong)_1px,transparent_1px)] opacity-40" style={{ backgroundSize: `${100 / COLUMNS}% ${100 / ROWS}%` }} /> : null}
          <div ref={grid} data-room className="dna-night relative grid h-[27rem] sm:h-[36rem]" style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))` }}>
            {ghost ? <div aria-hidden="true" style={area(ghost)} className={cn("pointer-events-none z-10 m-1 rounded-dna-control border-2 border-dashed", fits(layout, ghost) ? "border-dna-ink" : "border-dna-amber")} /> : null}
            {readingOrder(layout).map((p) => (
              <button
                key={p.id}
                type="button"
                data-piece={p.id}
                aria-pressed={p.id === chosen}
                aria-label={`${PIECES[p.id].label}, column ${p.x + 1}, row ${p.y + 1}`}
                style={area(p)}
                onClick={() => setPicked(p.id)}
                onKeyDown={onKeyDown(p.id)}
                onPointerDown={onPointerDown(p.id)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => { drag.current = null; setGhost(null); }}
                className={cn("relative m-1.5 flex min-w-0 cursor-grab touch-none flex-col overflow-hidden rounded-dna-tag text-left active:cursor-grabbing", PIECES[p.id].w > 1 && "gap-1.5 p-2.5 sm:p-4", p.id === "door" && "pt-7 sm:pt-10", p.id === "bench" && "justify-start", p.id === chosen && "outline-2 outline-offset-2 outline-dna-ink", ghost?.id === p.id && "opacity-50")}
              >
                <Furniture id={p.id} />
                {PIECES[p.id].w > 1 ? (
                  // The words sit on a dark plate, so they read well on any wall.
                  <span className={cn("relative flex min-w-0 flex-col gap-1.5", (p.id === "bench" || p.id === "shelf") && "w-fit max-w-[68%] rounded-dna-tag bg-dna-base px-2 py-1", p.id === "bench" && "max-w-full")}>
                    <span className="text-dna-xs font-semibold text-dna-ink">{PIECES[p.id].label}</span>
                    <span className={p.id === "shelf" ? "sr-only" : "hidden sm:block"}><Contents id={p.id} /></span>
                  </span>
                ) : (
                  <Contents id={p.id} />
                )}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="mt-3 min-h-6 text-dna-sm text-dna-ink">{said}</p>
        <div className="mt-2"><UndoRow onUndo={() => { setHistory(undo); setSaid(""); }} onRedo={() => { setHistory(redo); setSaid(""); }} onReset={() => { setHistory((h) => change(h, FIRST_ROOM)); setSaid(""); }} canUndo={history.past.length > 0} canRedo={history.future.length > 0} /></div>
      </section>

      <div className="flex min-w-0 flex-col gap-5">
        <section aria-label="Walls" className={card}>
          <Choice legend="Walls" options={wallNames} value={wall} onChange={(next) => setHistory((h) => change(h, { ...h.now, wall: next }))} swatch={(w) => WALLS[w].trim} />
        </section>
        <section aria-labelledby="chosen" className={card}>
          <h2 id="chosen" className="text-dna-md font-semibold text-dna-ink">{chosen ? PIECES[chosen].label : "Choose a piece"}</h2>
          {chosen ? (
            <>
              <p className="mt-1 text-dna-sm text-dna-titanium">{PIECES[chosen].about}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {([["Left", -1, 0], ["Right", 1, 0], ["Up", 0, -1], ["Down", 0, 1]] as const).map(([name, dx, dy]) => <button key={name} type="button" onClick={() => nudge(chosen, dx, dy)} className={secondary}>{name}</button>)}
              </div>
              <button type="button" onClick={() => putAway(chosen)} className={cn(quiet, "mt-2")}>Put it away</button>
            </>
          ) : <p className="mt-1 text-dna-sm text-dna-titanium">Pick one in the Room, or take one from the tray.</p>}
        </section>
        <section aria-labelledby="tray" className={card}>
          <h2 id="tray" className="text-dna-md font-semibold text-dna-ink">Tray</h2>
          {tray.length ? (
            <ul className="mt-2 divide-y divide-dna-line-strong/40">{tray.map((id) => <li key={id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><span className="block text-dna-sm text-dna-ink">{PIECES[id].label}</span><span className="block text-dna-xs text-dna-titanium">{PIECES[id].about}</span></span><button type="button" onClick={() => add(id)} aria-label={`Place ${PIECES[id].label}`} className={secondary}>Place</button></li>)}</ul>
          ) : <p className="mt-1 text-dna-sm text-dna-titanium">Everything is in your Room.</p>}
        </section>
        <section aria-labelledby="phone" className={card}>
          <h2 id="phone" className="text-dna-md font-semibold text-dna-ink">On a visitor’s phone</h2>
          <ol className="mt-2 flex flex-col gap-2" data-phone>
            {readingOrder(layout).filter((p) => PIECES[p.id].w > 1).map((p) => <li key={p.id} className="rounded-dna-control bg-dna-base p-3"><p className="mb-1 text-dna-xs font-semibold text-dna-ink">{PIECES[p.id].label}</p><Contents id={p.id} /></li>)}
          </ol>
        </section>
      </div>
    </div>
  );
}
