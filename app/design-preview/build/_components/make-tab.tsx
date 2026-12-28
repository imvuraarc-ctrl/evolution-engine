"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { combine, editStep, readyToFinish, RECIPES, startProject, type Project, type Recipe } from "./house";
import { card, field, quiet, secondary } from "./parts";

export function MakeTab() {
  const [project, setProject] = useState<Project | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [shelf, setShelf] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const stage = project === null ? "none" : project.finished ? "finished" : "making";
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
    moved.current = true;
  }, [stage]);

  const take = (recipe: Recipe) => {
    setSent(false);
    setEditing(null);
    setProject((p) => (p && !p.finished ? combine(p, recipe) : startProject(recipe)));
  };
  const tick = (index: number) => setProject((p) => p && { ...p, steps: p.steps.map((s, i) => (i === index ? { ...s, done: !s.done } : s)) });
  const making = project && !project.finished ? project : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <section aria-labelledby="recipes" className="flex min-w-0 flex-col gap-4">
        <h2 id="recipes" className="text-dna-md font-semibold text-dna-ivory">Posts you can use</h2>
        {RECIPES.map((recipe) => {
          const taken = making?.grewFrom.includes(recipe.from) ?? false;
          return (
            <article key={recipe.title} className={cn(card, "border-r-[1.5px] border-r-dna-gold")}>
              <p className="text-dna-xs text-dna-titanium">{recipe.from}</p>
              <h3 className="font-dna-serif text-dna-lg font-medium text-dna-ivory">{recipe.title}</h3>
              <dl className="mt-3 flex flex-col gap-3 text-dna-sm">
                <div><dt className="font-medium text-dna-ivory">Makes</dt><dd className="text-dna-titanium">{recipe.makes}</dd></div>
                <div><dt className="font-medium text-dna-ivory">You need</dt><dd className="text-dna-titanium">{recipe.needs.join(" · ")}</dd></div>
                <div><dt className="font-medium text-dna-ivory">Steps</dt><dd><ol className="list-decimal pl-5 text-dna-titanium">{recipe.steps.map((s) => <li key={s}>{s}</li>)}</ol></dd></div>
                <div><dt className="font-medium text-dna-ivory">What went wrong</dt><dd className="text-dna-titanium">{recipe.wentWrong}</dd></div>
              </dl>
              {/* Gold only while nothing is on the bench: afterwards the one main action is finishing. */}
              <button type="button" onClick={() => take(recipe)} disabled={taken} aria-label={`${making && !taken ? "Add to my project" : "Take this route"}: ${recipe.title}`} className={cn("dna-btn mt-4", !making && !project && recipe === RECIPES[0] ? "dna-btn-primary" : "dna-btn-secondary")}>
                {taken ? "On your bench" : making ? "Add to my project" : "Take this route"}
              </button>
            </article>
          );
        })}
      </section>

      <div className="flex min-w-0 flex-col gap-5">
        <section aria-labelledby="bench" className={card}>
          <h2 id="bench" ref={heading} tabIndex={-1} className="text-dna-md font-semibold text-dna-ivory outline-none">{stage === "finished" ? "Finished" : "Your workbench"}</h2>
          {making ? (
            <>
              <label htmlFor="making" className="mt-3 mb-1.5 block text-dna-sm font-medium text-dna-ivory">What are you making?</label>
              <input id="making" value={making.title} maxLength={60} onChange={(e) => setProject({ ...making, title: e.target.value })} className={cn(field, "h-11")} />
              <ul className="mt-4 flex flex-col gap-1">
                {making.steps.map((s, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {editing === i ? (
                      <form className="flex w-full flex-wrap items-center gap-2 py-1" onSubmit={(e) => { e.preventDefault(); const text = String(new FormData(e.currentTarget).get("step")).trim(); if (text) setProject(editStep(making, i, text)); setEditing(null); }}>
                        <input name="step" aria-label={`Step ${i + 1}`} defaultValue={s.text} maxLength={140} autoFocus className={cn(field, "h-10 flex-1 basis-48")} />
                        <button type="submit" className={secondary}>Save</button>
                      </form>
                    ) : (
                      <>
                        <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-start gap-3 py-2 text-dna-sm text-dna-ivory">
                          <input type="checkbox" checked={s.done} onChange={() => tick(i)} className="mt-1 size-4 shrink-0 accent-[#ebe5d8]" />
                          <span className="min-w-0"><span className={cn("break-words", s.done && "text-dna-titanium line-through")}>{s.text}</span><span className="block text-dna-xs text-dna-titanium">{s.from ? `from ${s.from}` : "changed by you"}</span></span>
                        </label>
                        <button type="button" onClick={() => setEditing(i)} aria-label={`Change step ${i + 1}`} className={quiet}>Change</button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-dna-xs text-dna-titanium">Grew from {making.grewFrom.join(" and ")}. That always stays with it.</p>
              <button type="button" disabled={!readyToFinish(making) || !making.title.trim()} onClick={() => { setShelf((all) => [making.title.trim(), ...all]); setProject({ ...making, finished: true }); }} className="dna-btn dna-btn-primary mt-4">It’s finished</button>
              {readyToFinish(making) ? null : <p className="mt-2 text-dna-xs text-dna-titanium">Tick every step first.</p>}
            </>
          ) : project ? (
            <>
              <p className="mt-2 font-dna-serif text-dna-xl font-medium break-words text-dna-ivory">{project.title}</p>
              <p className="mt-1 text-dna-sm text-dna-titanium">It’s on your shelf. That’s everything: a good place to stop.</p>
              <div className="mt-5 border-t border-dna-line-strong/40 pt-4">
                <p className="text-dna-sm text-dna-ivory">Want {project.grewFrom[0]} to know?</p>
                <p className="mt-1 text-dna-xs text-dna-titanium">“I made this” sends your result once. Only they see it, unless you both agree to show it. It isn’t a conversation.</p>
                {sent ? <p role="status" className="mt-3 text-dna-sm text-dna-ivory">✓ In the real City, it would be sent now.</p> : <button type="button" onClick={() => setSent(true)} className={cn(secondary, "mt-3")}>I made this</button>}
              </div>
            </>
          ) : <p className="mt-2 text-dna-sm text-dna-titanium">Empty. Take a route to start, then make it your own.</p>}
        </section>
        <section aria-labelledby="shelf" className={card}>
          <h2 id="shelf" className="text-dna-md font-semibold text-dna-ivory">Your shelf</h2>
          {shelf.length ? <ul className="mt-2 flex flex-col gap-2" data-shelf>{shelf.map((title, i) => <li key={i} className="rounded-dna-control bg-dna-base p-3 text-dna-sm break-words text-dna-ivory">{title}</li>)}</ul> : <p className="mt-2 text-dna-sm text-dna-titanium">Finished work goes here. No points, no ranks.</p>}
        </section>
      </div>
    </div>
  );
}
