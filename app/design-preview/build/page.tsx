import type { Metadata } from "next";
import { Meridian } from "@/components/console/meridian";
import { BuildTabs } from "./_components/tabs";

export const metadata: Metadata = { title: "Build your place · concept preview" };

/**
 * /design-preview/build: build mode and the recipe card (docs/social/phase-6-plan.md, step 1), for the owner's
 * review. Sample people only; no database, AI or network calls; nothing is saved; not in the navigation.
 */
export default function BuildPreviewPage() {
  return (
    <main className="mx-auto flex max-w-[80rem] flex-col gap-6 px-5 py-8 sm:px-8">
      <header>
        <div className="flex flex-wrap items-center gap-4">
          <Meridian size={40} label="Evo Engine mark" />
          <p className="rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">Concept preview · sample people, not real · nothing is saved or sent</p>
        </div>
        <h1 className="mt-4 font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">Build a place that’s yours</h1>
        <p className="mt-3 max-w-2xl text-dna-sm text-dna-titanium">Shape your building, arrange your Room, then make something from another person’s method.</p>
      </header>
      <BuildTabs />
    </main>
  );
}
