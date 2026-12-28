"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { Building } from "./building";
import { begin, change, DOORS, EXTRAS, extraProblem, FIRST_HOUSE, redo, ROOFS, STONES, undo, WINDOWS, type Extra, type House } from "./house";
import { card, Choice, UndoRow } from "./parts";

const NEIGHBOURS: { name: string; house: House; posts: number }[] = [
  { name: "Thread Count", house: { stone: "sand", roof: "gable", door: "arch", window: "arched", extras: ["lamps"] }, posts: 2 },
  { name: "Offcuts", house: { stone: "moss", roof: "steps", door: "plain", window: "tall", extras: ["garden"] }, posts: 3 },
  { name: "Blue Loom", house: { stone: "ivory", roof: "vault", door: "double", window: "round", extras: ["planters"] }, posts: 1 },
];
const stoneNames = Object.fromEntries(Object.entries(STONES).map(([id, s]) => [id, s.label])) as Record<House["stone"], string>;

export function BuildingTab() {
  const [history, setHistory] = useState(() => begin(FIRST_HOUSE));
  const house = history.now;
  const set = (part: Partial<House>) => setHistory((h) => change(h, { ...h.now, ...part }));
  const toggle = (extra: Extra) => set({ extras: house.extras.includes(extra) ? house.extras.filter((e) => e !== extra) : [...house.extras, extra] });
  const words = `${STONES[house.stone].label} building, ${ROOFS[house.roof].toLowerCase()} roof, ${DOORS[house.door].toLowerCase()} door, ${WINDOWS[house.window].toLowerCase()} windows, two of them lit`;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <section aria-labelledby="yours" className={card}>
          <h2 id="yours" className="text-dna-md font-semibold text-dna-ink">Your building</h2>
          <div className="dna-night mt-4 rounded-dna-control bg-dna-base p-4"><div className="mx-auto max-w-md"><Building house={house} posts={2} yours label={words} /></div></div>
          <p className="text-dna-xs text-dna-titanium">Two gold windows, because this sample Room has two posts. How a building looks says nothing about how much somebody posts.</p>
        </section>
        <section aria-labelledby="air" className={card}>
          <h2 id="air" className="text-dna-md font-semibold text-dna-ink">On your street, from the air</h2>
          <ul className="dna-night mt-3 grid grid-cols-2 gap-x-3 gap-y-4 rounded-dna-control bg-dna-base p-3 sm:grid-cols-4">
            <li><Building house={house} posts={2} air yours /><p className="mt-1 text-center text-dna-xs font-medium text-dna-ink">Yours</p></li>
            {NEIGHBOURS.map((n) => <li key={n.name}><Building house={n.house} posts={n.posts} air /><p className="mt-1 text-center text-dna-xs text-dna-titanium">{n.name}</p></li>)}
          </ul>
        </section>
      </div>
      <section aria-labelledby="pieces" className={cn(card, "flex flex-col gap-5")}>
        <div>
          <h2 id="pieces" className="text-dna-md font-semibold text-dna-ink">Pieces</h2>
          <p className="mt-1 text-dna-sm text-dna-titanium">All of them are yours from the first day.</p>
        </div>
        <Choice legend="Stone" options={stoneNames} value={house.stone} onChange={(stone) => set({ stone })} swatch={(s) => STONES[s].top} />
        <Choice legend="Roof" options={ROOFS} value={house.roof} onChange={(roof) => set({ roof })} />
        <Choice legend="Door" options={DOORS} value={house.door} onChange={(door) => set({ door })} />
        <Choice legend="Windows" options={WINDOWS} value={house.window} onChange={(window) => set({ window })} />
        <fieldset className="min-w-0">
          <legend className="mb-2 text-dna-sm font-medium text-dna-ink">Extras</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(EXTRAS) as Extra[]).map((extra) => {
              const on = house.extras.includes(extra);
              const blocked = extraProblem(house, extra) !== null;
              return (
                <label key={extra} className={cn("flex min-h-10 items-center gap-2 rounded-dna-control bg-dna-base px-3 text-dna-sm ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2", blocked ? "cursor-not-allowed text-dna-titanium ring-1 ring-dna-line-faint" : on ? "cursor-pointer font-semibold text-dna-ink ring-2 ring-dna-ink" : "cursor-pointer text-dna-titanium ring-1 ring-dna-line-strong hover:text-dna-ink")}>
                  <input type="checkbox" checked={on} disabled={blocked} onChange={() => toggle(extra)} aria-describedby={blocked ? "garden-why" : undefined} className="sr-only" />
                  <span aria-hidden="true">{on ? "✓" : "+"}</span>
                  {EXTRAS[extra]}
                </label>
              );
            })}
          </div>
          <p id="garden-why" className="mt-2 min-h-5 text-dna-xs text-dna-titanium">{extraProblem(house, "garden") ?? ""}</p>
        </fieldset>
        <UndoRow onUndo={() => setHistory(undo)} onRedo={() => setHistory(redo)} onReset={() => setHistory((h) => change(h, FIRST_HOUSE))} canUndo={history.past.length > 0} canRedo={history.future.length > 0} />
      </section>
    </div>
  );
}
