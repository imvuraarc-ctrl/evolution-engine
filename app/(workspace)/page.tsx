import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Meridian } from "@/components/console/meridian";
import { ActionCard, ApprovalCard, OwnerPost, SuggestionCard } from "@/components/home/cards";
import { CheckInNow } from "@/components/home/check-in";
import { Composer } from "@/components/home/composer";
import { GlanceSkeleton, WorkspaceGlance } from "@/components/home/glance";
import { CareCard, FirstRun } from "@/components/home/trust";
import { listProjects } from "@/server/services/projects";
import { getEngineState } from "@/server/services/engine";
import { getHomeFeed, getTodayFacts, type TodayFacts } from "@/server/services/home";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Home",
  description: "Your posts and what the engine noticed, most relevant to your work first.",
};

/**
 * Home (Phase 4, approved in /design-preview/home): the owner's posts and the
 * engine's cards in one feed ranked by relevance to the owner's work, with a
 * Today panel beside it and the old Overview kept whole underneath ("Your
 * workspace"). Every value is real; the feed ends when you're up to date.
 */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div data-display="obsidian" className="flex flex-col gap-12">
      <Suspense fallback={<FeedSkeleton />}>
        <HomeFeed searchParams={searchParams} />
      </Suspense>
      <section aria-labelledby="glance-title" className="flex flex-col gap-4">
        <h2 id="glance-title" className="font-dna-serif text-dna-xl font-medium text-dna-ivory">
          Your workspace
        </h2>
        <Suspense fallback={<GlanceSkeleton />}>
          <WorkspaceGlance />
        </Suspense>
      </section>
    </div>
  );
}

function greeting(now: Date): string {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

async function HomeFeed({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const params = await searchParams;
  const earlier = params.earlier === "1";
  const ctx = await getWorkspaceContext();
  const [feed, engine, today, projects] = await Promise.all([getHomeFeed(ctx, { earlier }), getEngineState(ctx), getTodayFacts(ctx), listProjects(ctx)]);
  const engineOn = !engine.paused;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <header>
          <p className="dna-eyebrow">Home</p>
          <h1 className="mt-2 font-dna-serif text-dna-2xl font-medium text-dna-ivory md:text-dna-3xl">{greeting(new Date())}</h1>
          <p className="mt-2 max-w-xl text-dna-sm text-dna-titanium">
            Your posts and what the engine noticed, most relevant to your work first. The engine works inside your workspace on its own, with Undo; anything that leaves this machine waits for your yes. The feed ends when you’re up to date.
          </p>
        </header>
        <TodayGrid today={today} />
        {engine.firstRunSeenAt === null ? (
          <FirstRun
            sources={engine.sources}
            paused={engine.paused}
            schedule={{ frequency: engine.frequency, quietStart: engine.quietStart, quietEnd: engine.quietEnd, checkInTimes: engine.checkInTimes, reactions: engine.reactions, maxCards: engine.maxCards }}
          />
        ) : null}
        <Composer projects={projects.filter((p) => p.status !== "archived").map((p) => ({ id: p.id, name: p.name }))} />
        <ol id="feed" className="flex scroll-mt-24 flex-col gap-4" aria-label="Your feed, most relevant first">
          {feed.items.map((item) => (
            <li key={item.key} className="flex flex-col gap-3">
              {item.type === "post" ? (
                <>
                  <OwnerPost post={item.post} />
                  {item.care === "card" ? <CareCard engineOn={engineOn} /> : null}
                  {item.care === "line" ? (
                    <p className="text-dna-xs text-dna-titanium">
                      Kept out of the engine’s work. Support is listed in{" "}
                      <Link href="/settings#engine" className="underline decoration-dna-line-strong underline-offset-[3px]">
                        Settings
                      </Link>
                      .
                    </p>
                  ) : null}
                </>
              ) : item.type === "suggestion" ? (
                <SuggestionCard suggestion={item.suggestion} />
              ) : item.type === "action" ? (
                <ActionCard action={item.action} />
              ) : (
                <ApprovalCard approval={item.approval} />
              )}
            </li>
          ))}
          <li className="flex flex-col items-center gap-3 py-6 text-center">
            <Meridian size={24} ticks={false} />
            <p className="font-dna-serif text-dna-lg text-dna-ivory">{feed.items.length === 0 ? "Nothing here yet" : "You’re up to date"}</p>
            {feed.items.length === 0 ? <p className="max-w-sm text-dna-sm text-dna-titanium">Share a thought, a photo or something you finished. The engine’s notes appear here too.</p> : null}
            {feed.earlierCount > 0 ? (
              <Link href="/?earlier=1#feed" className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-sm">
                Show earlier ({feed.earlierCount})
              </Link>
            ) : feed.showingEarlier ? (
              <Link href="/" className="dna-btn dna-btn-quiet px-3 py-1.5 text-dna-sm">
                Show the last two weeks only
              </Link>
            ) : null}
          </li>
        </ol>
      </div>
      <TodayPanel today={today} />
    </div>
  );
}

const fmt = (n: number) => n.toLocaleString("en-US");
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });

const NOT_RUNNING: Record<string, string> = {
  off: "The engine's background check is turned off for this server, so nothing runs on its own.",
  never_started: "Its background check didn't start in this server, so nothing runs on its own. Restart the app to start it.",
  stalled: "Its background check has stopped, so nothing runs on its own. Restart the app to start it again.",
};

/** Whether the engine is actually running in this server, and what its last look found. Never silent. */
function EngineHeartbeat({ engine }: { engine: TodayFacts["engine"] }) {
  const health = engine.scheduler;
  return (
    <div className="mt-2 flex flex-col gap-1 text-dna-xs text-dna-titanium" data-engine-heartbeat={health.state}>
      {health.state === "running" ? (
        <p>
          Engine running{health.lastBeatAt ? (
            <>
              {" "}· checked <span className="font-dna-mono text-dna-ivory tabular-nums">{clock(health.lastBeatAt)}</span>
            </>
          ) : null}
        </p>
      ) : (
        <p role="status" className="flex items-start gap-1.5 font-medium text-dna-amber">
          <span aria-hidden className="mt-1 size-2 shrink-0 rotate-45 bg-dna-amber" />
          <span>
            {health.state === "outdated"
              ? "Engine needs a restart. It is still running the code from before the app was updated. Restart the app to load the update."
              : `Engine idle: not running. ${NOT_RUNNING[health.reason]}`}
            {health.lastBeatAt ? ` Last check ${clock(health.lastBeatAt)}.` : ""}
          </span>
        </p>
      )}
      {engine.lastLook ? (
        <p>
          <span className="font-dna-mono text-dna-ivory tabular-nums">{clock(engine.lastLook.at)}</span> {engine.lastLook.text}
        </p>
      ) : null}
    </div>
  );
}

function todayRows(today: TodayFacts) {
  return [
    ["Tasks ready to run", fmt(today.readyTasks)],
    ["Objectives due this week", fmt(today.dueThisWeek)],
    ["AI used today", `${fmt(today.usage.tokens)} / ${fmt(today.usage.limit)}`],
  ] as const;
}

function TodayGrid({ today }: { today: TodayFacts }) {
  return (
    <aside aria-label="Today" className="grid grid-cols-2 gap-2 lg:hidden">
      {todayRows(today).map(([label, value]) => (
        <span key={label} className="rounded-dna-control bg-dna-raised px-3 py-2 ring-1 ring-dna-line-faint ring-inset last:col-span-2">
          <span className="block font-dna-mono text-dna-sm text-dna-ivory tabular-nums">{value}</span>
          <span className="block text-dna-xs text-dna-titanium">{label}</span>
        </span>
      ))}
    </aside>
  );
}

function TodayPanel({ today }: { today: TodayFacts }) {
  const e = today.engine;
  return (
    <aside aria-labelledby="today-title" className="hidden lg:block">
      <div className="dna-surface-raised sticky top-24 rounded-dna-card p-5">
        <h2 id="today-title" className="text-dna-md font-semibold text-dna-ivory">
          Today
        </h2>
        <dl className="mt-3 flex flex-col gap-3">
          {todayRows(today).map(([label, value]) => (
            <div key={label}>
              <dt className="text-dna-xs text-dna-titanium">{label}</dt>
              <dd className="font-dna-mono text-dna-md text-dna-ivory tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 border-t border-dna-line-faint pt-3 text-dna-xs text-dna-titanium">
          Engine budget today{" "}
          <span className="font-dna-mono text-dna-ivory tabular-nums">
            {fmt(e.tokens)} / {fmt(e.limit)}
          </span>
        </p>
        <p className="mt-2 text-dna-xs text-dna-titanium">
          {e.paused ? (
            <>
              <span className="font-medium text-dna-ivory">Engine paused</span> ·{" "}
              <Link href="/settings#engine" className="underline decoration-dna-line-strong underline-offset-[3px]">
                turn it back on
              </Link>
            </>
          ) : e.nextCheckIn ? (
            <>
              Next check-in <span className="font-dna-mono text-dna-ivory tabular-nums">{e.nextCheckIn}</span>
              {e.quiet ? ` · quiet hours ${e.quiet}` : ""}
            </>
          ) : (
            "No check-ins scheduled"
          )}
        </p>
        <EngineHeartbeat engine={e} />
        <CheckInNow disabled={!e.hasProvider} title={e.hasProvider ? "Ask the engine to look now" : "Set up an AI provider first"} />
        <p className="mt-4 border-t border-dna-line-faint pt-3 text-dna-xs text-dna-titanium">
          <Link href="/settings#engine" className="underline decoration-dna-line-strong underline-offset-[3px]">
            What the engine knows
          </Link>{" "}
          · sources, rules and pause
        </p>
      </div>
    </aside>
  );
}

function FeedSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading Home…</span>
      <div className="dna-surface-raised h-40 rounded-dna-card" />
      <div className="dna-surface-raised h-32 rounded-dna-card" />
    </div>
  );
}
