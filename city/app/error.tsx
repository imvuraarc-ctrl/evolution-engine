"use client";

import { Lead, PageTitle, secondary } from "@city/components/parts";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="dna-ceramic-body min-h-dvh p-4">
      <div className="dna-display mx-auto max-w-xl px-6 py-10">
        <PageTitle>Something went wrong</PageTitle>
        <Lead>Try again, or come back in a minute.</Lead>
        <button type="button" onClick={reset} className={`${secondary} mt-6`}>Try again</button>
      </div>
    </main>
  );
}
