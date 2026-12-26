import type { Metadata } from "next";
import { Suspense } from "react";
import { Meridian } from "@/components/console/meridian";
import { CityExplorer } from "./_components/explorer";

export const metadata: Metadata = { title: "The City from the air · concept preview" };

/**
 * /design-preview/city: the City as a true flyover (owner direction, 2026-12-11; docs/social/experience.md §2),
 * for the owner's review. Sample people only; no database, AI or network calls; not in the navigation.
 */
export default function CityPreviewPage() {
  return (
    <main className="mx-auto flex max-w-[80rem] flex-col gap-6 px-5 py-8 sm:px-8 md:py-8">
      <header>
        <div className="flex flex-wrap items-center gap-4">
          <Meridian size={40} label="Evo Engine mark" />
          <p className="rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">Concept preview · sample people, not real · nothing is sent</p>
        </div>
        <h1 className="mt-4 font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">Fly over the city, then drop in</h1>
        <p className="mt-3 max-w-2xl text-dna-sm text-dna-titanium">Drag to glide. Choose a name to go down: district, street, front door, then inside. Prefer to read? Switch to the list.</p>
      </header>
      <Suspense fallback={<p role="status" className="text-dna-sm text-dna-titanium">Opening the City…</p>}>
        <CityExplorer />
      </Suspense>
    </main>
  );
}
