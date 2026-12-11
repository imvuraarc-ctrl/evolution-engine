import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Composer, Feed } from "./_components/feed";
import { PreviewFrame } from "./_components/frame";
import { CareCard, EngineKnows, FirstRun } from "./_components/trust";

export const metadata: Metadata = { title: "Home & the engine's voice · concept preview" };

/**
 * /design-preview/home: the proposal in docs/social/feed.md, for the owner's
 * review. The new top navigation and relocated Companion, Home as a feed, and
 * the trust screens. Labelled sample data; no AI or database calls; not in
 * the navigation; the real app is unchanged.
 */

function Display({ id, eyebrow, title, intro, children }: { id: string; eyebrow: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="dna-display scroll-mt-24 p-5 md:p-8">
      <p className="dna-eyebrow">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-2 font-dna-serif text-dna-xl font-medium text-dna-ivory md:text-dna-2xl">
        {title}
      </h2>
      {intro ? <p className="mt-2 max-w-2xl text-dna-sm text-dna-titanium">{intro}</p> : null}
      <div className="mt-6">{children}</div>
    </section>
  );
}

const TODAY = [
  ["Tasks ready to run", "2"],
  ["Objectives due this week", "1"],
  ["AI used today", "21,300 / 300,000"],
] as const;

export default function HomePreviewPage() {
  return (
    <PreviewFrame>
      <main id="main" className="mx-auto flex max-w-[90rem] flex-col gap-6 px-3 pt-4 pb-10 md:px-6 md:pt-6">
        <p className="w-fit rounded-dna-tag bg-dna-base px-2.5 py-1 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
          Concept preview · sample data, not your real posts · nothing here is saved or sent
        </p>

        <section id="feed" aria-labelledby="feed-title" className="dna-display scroll-mt-24 p-4 md:p-8">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex min-w-0 flex-col gap-5">
              <header>
                <p className="dna-eyebrow">Home</p>
                <h1 id="feed-title" className="mt-2 font-dna-serif text-dna-2xl font-medium text-dna-ivory md:text-dna-3xl">
                  Good morning
                </h1>
                <p className="mt-2 max-w-xl text-dna-sm text-dna-titanium">
                  Your posts and what the engine noticed, most relevant to your work first. The engine works inside your workspace on its own, with Undo; anything that leaves this machine waits for your yes. The feed ends when you’re up to date.
                </p>
              </header>
              <aside aria-label="Today" className="grid grid-cols-2 gap-2 lg:hidden">
                {TODAY.map(([label, value]) => (
                  <span key={label} className="rounded-dna-control bg-dna-raised px-3 py-2 ring-1 ring-dna-line-faint ring-inset last:col-span-2">
                    <span className="block font-dna-mono text-dna-sm text-dna-ivory tabular-nums">{value}</span>
                    <span className="block text-dna-xs text-dna-titanium">{label}</span>
                  </span>
                ))}
              </aside>
              <Composer />
              <Feed />
            </div>
            <aside aria-labelledby="today-title" className="hidden lg:block">
              <div className="dna-surface-raised sticky top-24 rounded-dna-card p-5">
                <h2 id="today-title" className="text-dna-md font-semibold text-dna-ivory">Today</h2>
                <dl className="mt-3 flex flex-col gap-3">
                  {TODAY.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-dna-xs text-dna-titanium">{label}</dt>
                      <dd className="font-dna-mono text-dna-md text-dna-ivory tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 border-t border-dna-line-faint pt-3 text-dna-xs text-dna-titanium">
                  Engine budget today <span className="font-dna-mono text-dna-ivory tabular-nums">9,400 / 60,000</span>
                </p>
                <p className="mt-2 text-dna-xs text-dna-titanium">
                  Next check-in <span className="font-dna-mono text-dna-ivory tabular-nums">13:00</span> · quiet hours from 21:00
                </p>
                <button type="button" className="dna-btn dna-btn-quiet mt-3 px-2.5 py-1 text-dna-xs">
                  Check in now
                </button>
                <p className="mt-4 border-t border-dna-line-faint pt-3 text-dna-xs text-dna-titanium">
                  Later, with the City: a <span className="text-dna-ivory">Feed · Fly over</span> switch here turns this list into the aerial view.
                </p>
              </div>
            </aside>
          </div>
        </section>

        <Display
          id="first-run"
          eyebrow="First visit to Home"
          title="The first-run explanation"
          intro="Shown once. The engine is autonomous by default; this says what it does on its own, what always waits for you, and puts the controls one click away."
        >
          <FirstRun />
        </Display>

        <Display
          id="knows"
          eyebrow="Settings"
          title="What the engine knows"
          intro="Every source switch, a pause-all switch, your rules (policies), and every learned item with where it came from. Each can be edited or deleted."
        >
          <EngineKnows />
        </Display>

        <Display
          id="care"
          eyebrow="When a post suggests distress"
          title="The care card"
          intro="Shown instead of suggestions. The post is not used as workflow data, and nothing leaves this machine. An on-device phrase screen decides first; the model can only add this card, never remove it."
        >
          <CareCard />
        </Display>

        <Display
          id="other-pages"
          eyebrow="The rest of the app"
          title="Other destinations keep their pages"
          intro="Evolution Lab, Agents, Projects, Objectives and Activity keep the content they have now (converted in Stage 2). Only the frame around them changes: the left rail goes, the top bar carries the navigation, and the Companion sits at its right."
        >
          <p className="text-dna-sm text-dna-titanium">In this preview those links come here instead of leaving the page.</p>
        </Display>
      </main>
    </PreviewFrame>
  );
}
