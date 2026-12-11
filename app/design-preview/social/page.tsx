import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { DNA_COLORS } from "@/lib/design/tokens";
import { polar } from "@/lib/design/meridian-geometry";
import { Meridian } from "@/components/console/meridian";
import { CityPreview } from "./_components/city";
import { EncounterPreview } from "./_components/encounter";
import { CARAVAN, CITY_ITEMS, DISTRICTS, ROOM } from "./_components/sample";

export const metadata: Metadata = { title: "Social layer · concept preview" };

/**
 * /design-preview/social: the social layer as a concept, for the owner's
 * review (docs/social). Static sample data, clearly labelled; no AI or
 * database calls; not in the navigation; nothing here exists in the app.
 */

const SECTIONS = [
  ["city", "The City"],
  ["list", "List view"],
  ["room", "A Room"],
  ["caravan", "A caravan"],
  ["encounter", "An Encounter"],
] as const;

function Section({ id, eyebrow, title, intro, children }: { id: string; eyebrow: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-8 border-t border-dna-line-faint pt-12">
      <p className="dna-eyebrow">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-2 font-dna-serif text-dna-xl font-medium text-dna-ivory md:text-dna-2xl">
        {title}
      </h2>
      {intro ? <p className="mt-3 max-w-2xl text-dna-sm text-dna-titanium">{intro}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function SampleTag() {
  return (
    <span className="w-fit rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
      Sample data, not real people
    </span>
  );
}

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("dna-surface-raised flex min-w-0 flex-col gap-4 rounded-dna-card p-5", className)}>
      <h4 className="text-dna-sm font-semibold text-dna-ivory">{title}</h4>
      {children}
    </section>
  );
}

/** The Room's own accent ring (its Meridian colour), never a signal colour. */
const ROOM_RING = "#a99fc0";

export default function SocialPreviewPage() {
  return (
    <div className="mx-auto flex max-w-[75rem] flex-col gap-16 px-5 py-12 sm:px-8 md:py-16">
      <header className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Meridian size={40} label="Evolution Engine mark" />
          <span className="flex flex-col leading-tight">
            <span className="text-dna-md font-semibold tracking-tight text-dna-ivory">Evolution Engine</span>
            <span className="dna-eyebrow">Social layer · concept preview</span>
          </span>
        </div>
        <h1 className="max-w-3xl font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">
          Not an office with a machine. A city.
        </h1>
        <p className="max-w-2xl text-dna-sm text-dna-titanium">
          A concept for the social layer described in <span className="text-dna-ivory">docs/social</span>: the City, Rooms, caravans
          and Encounters. Nothing here exists in the app yet. This page uses invented sample people and numbers, makes no AI or
          database calls, is not in the navigation, and waits for your approval of the plan.
        </p>
        <nav aria-label="Preview sections">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-dna-xs">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-dna-titanium underline-offset-4 transition-opacity duration-150 hover:text-dna-ivory hover:underline">
                  {label}
                </a>
              </li>
            ))}
            <li>
              <a href="/design-preview" className="text-dna-titanium underline-offset-4 hover:text-dna-ivory hover:underline">
                Back to the design preview
              </a>
            </li>
          </ul>
        </nav>
      </header>

      <Section
        id="city"
        eyebrow="1 · The City"
        title="Fly over the city, then drop in"
        intro="Every upload is placed by AI into a district (a craft or an industry). From the air you see where people are making things right now. Turn the Frequency dial to tune the City to your own objective: unrelated districts fall into shadow, nothing is ranked by popularity. Scroll the skyline sideways on small screens."
      >
        <CityPreview />
      </Section>

      <Section
        id="list"
        eyebrow="2 · List view"
        title="The same city, as a list"
        intro="Always one switch away in the app, and what screen readers use: the same items, by district, each with why it is shown. In the product the Skyline / List switch picks one; both are shown here for review."
      >
        <div className="flex flex-col gap-8">
          <SampleTag />
          {DISTRICTS.map((district) => {
            const items = CITY_ITEMS.filter((item) => item.district === district.id);
            return (
              <section key={district.id} aria-labelledby={`list-${district.id}`} className="flex flex-col gap-3">
                <h3 id={`list-${district.id}`} className="flex flex-wrap items-baseline gap-x-3 text-dna-sm font-semibold text-dna-ivory">
                  {district.name}
                  <span className="dna-figure text-dna-xs font-normal text-dna-titanium">
                    {district.posts} posts{district.live ? ` · ${district.live} engines working live` : ""}
                  </span>
                </h3>
                {items.length ? (
                  <ul className="divide-y divide-dna-line-faint rounded-dna-card ring-1 ring-dna-line-faint ring-inset">
                    {items.map((item) => (
                      <li key={item.title} className="flex flex-col gap-1 px-4 py-3 md:flex-row md:items-baseline md:gap-4">
                        <span className="w-28 shrink-0 text-dna-xs text-dna-titanium">{item.kind}</span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-dna-sm text-dna-ivory">{item.title}</span>
                          <span className="text-dna-xs text-dna-titanium">
                            {item.room} · {item.when}
                          </span>
                          <span className="text-dna-xs text-dna-titanium">Why: {item.why}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-dna-xs text-dna-titanium">Nothing new here this week.</p>
                )}
              </section>
            );
          })}
        </div>
      </Section>

      <Section
        id="room"
        eyebrow="3 · A Room"
        title="A home with soul, not a profile"
        intro="Story, a Room song, albums, a diary, the Engine Shelf and a guestbook. Owners arrange modules and choose material, light mood and a Meridian colour, within limits that keep every Room readable and fast. No follower or like counts: visitors are counted for the owner only."
      >
        <div className="flex flex-col gap-4">
          <SampleTag />
          <div
            className="dna-display flex flex-col gap-6 rounded-dna-display p-5 ring-1 ring-dna-line-faint md:p-8"
            // The Room's light mood (Dusk): low warm light from the top-left, inside its own display.
            style={{ backgroundImage: "radial-gradient(70% 60% at 0% 0%, rgb(235 229 216 / 0.07), transparent 70%)" }}
          >
            <div className="flex flex-wrap items-start gap-5">
              <svg viewBox="0 0 64 64" className="size-16 shrink-0" aria-hidden="true">
                <circle cx={32} cy={32} r={26} fill="none" stroke={ROOM_RING} strokeWidth={2} />
                {(() => {
                  const [x, y] = polar(26, -135, 32);
                  return <circle cx={x} cy={y} r={5} fill={ROOM_RING} />;
                })()}
                <text x={32} y={38} textAnchor="middle" className="fill-dna-ivory font-dna-serif text-[18px]">
                  A
                </text>
              </svg>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="font-dna-serif text-dna-xl font-medium text-dna-ivory">{ROOM.name}</h3>
                <p className="text-dna-xs text-dna-titanium">
                  {ROOM.owner} · {ROOM.handle} · lives in {ROOM.district}
                </p>
                <p className="mt-2 max-w-2xl text-dna-sm text-dna-ivory">{ROOM.story}</p>
              </div>
              <p className="text-dna-xs text-dna-titanium">
                Look: {ROOM.look.material} · {ROOM.look.light} light · {ROOM.look.meridian} ring
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Panel title="Room song">
                <div className="flex items-center gap-3">
                  <span className="dna-btn dna-btn-secondary min-h-10 cursor-not-allowed px-3 text-dna-xs" aria-disabled="true">
                    Play (preview)
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-dna-sm text-dna-ivory">{ROOM.song.title}</span>
                    <span className="text-dna-xs text-dna-titanium">
                      {ROOM.song.artist} · <span className="dna-figure">{ROOM.song.length}</span>
                    </span>
                  </span>
                </div>
                <p className="text-dna-xs text-dna-titanium">Plays only when a visitor presses Play. No sound in this preview.</p>
              </Panel>
              <Panel title="Photo albums">
                <ul className="grid max-w-sm grid-cols-3 gap-2">
                  {ROOM.albums.map((album, i) => (
                    <li key={album.title} className="flex flex-col gap-1.5">
                      <svg viewBox="0 0 60 60" className="aspect-square w-full rounded-dna-control bg-dna-base ring-1 ring-dna-line-faint" aria-hidden="true">
                        <circle cx={30} cy={30} r={12 + i * 6} fill="none" stroke={DNA_COLORS.titaniumDim} strokeOpacity={0.6} />
                        <path d={`M0 ${40 - i * 4}H60`} stroke={DNA_COLORS.titaniumDim} strokeOpacity={0.4} />
                      </svg>
                      <span className="text-dna-xs text-dna-ivory">{album.title}</span>
                      <span className="dna-figure text-dna-xs text-dna-titanium">{album.count} photos</span>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="Diary">
                <ul className="flex flex-col gap-3">
                  {ROOM.diary.map((entry) => (
                    <li key={entry.title} className="flex flex-col gap-0.5">
                      <span className="text-dna-sm text-dna-ivory">{entry.title}</span>
                      <span className="text-dna-xs text-dna-titanium">{entry.when}</span>
                      <span className="text-dna-xs text-dna-titanium">{entry.excerpt}</span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>

            <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
              <Panel title="Engine Shelf">
                <ul className="grid gap-3 sm:grid-cols-3">
                  {ROOM.shelf.map((item) => (
                    <li key={item.title} className="flex flex-col gap-1 rounded-dna-control p-3 ring-1 ring-dna-line-faint ring-inset">
                      <span className="dna-eyebrow">{item.kind}</span>
                      <span className="text-dna-sm text-dna-ivory">{item.title}</span>
                      <span className="text-dna-xs text-dna-titanium">{item.detail}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-dna-xs text-dna-titanium">
                  Only what {ROOM.owner} chose to share: agents built, caravans published, objectives made public.
                </p>
              </Panel>
              <Panel title="Notes on the door">
                <ul className="flex flex-col gap-3">
                  {ROOM.guestbook.map((note) => (
                    <li key={note.from + note.when} className="flex flex-col gap-0.5 border-l border-dna-line-strong pl-3">
                      <span className="text-dna-sm text-dna-ivory">“{note.note}”</span>
                      <span className="text-dna-xs text-dna-titanium">
                        {note.from} · {note.when}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className="dna-btn dna-btn-secondary w-fit min-h-10 cursor-not-allowed px-3 text-dna-xs" aria-disabled="true">
                  Leave a note (preview only)
                </span>
              </Panel>
            </div>

            <div className="flex flex-col gap-2 text-dna-xs text-dna-titanium sm:flex-row sm:flex-wrap sm:gap-x-8">
              <span>
                Neighbours: <span className="text-dna-ivory">{ROOM.neighbours.join(" · ")}</span>
              </span>
              <span>
                Only {ROOM.owner} sees this: <span className="dna-figure text-dna-ivory">{ROOM.visitorsThisWeek}</span> visitors this week
              </span>
            </div>
          </div>
        </div>
      </Section>

      <Section
        id="caravan"
        eyebrow="4 · A caravan and its lineage"
        title="Workflows travel, and improve on the way"
        intro="A finished workflow, published with every private detail removed: the agent team, the plan and the outcome. Anyone can import it for review, adapt it and publish it again. Its lineage shows where it came from and how far it travelled. Reputation is impact, never likes."
      >
        <div className="flex flex-col gap-4">
          <SampleTag />
          <article aria-labelledby="caravan-title" className="dna-surface-raised grid gap-8 rounded-dna-card p-6 md:p-8 lg:grid-cols-[2fr_3fr]">
            <div className="flex flex-col gap-4">
              <span className="dna-eyebrow">Caravan · {CARAVAN.district}</span>
              <h3 id="caravan-title" className="font-dna-serif text-dna-xl font-medium text-dna-ivory">
                {CARAVAN.title}
              </h3>
              <p className="text-dna-sm text-dna-ivory">{CARAVAN.outcome}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-dna-xs">
                <dt className="text-dna-titanium">Team</dt>
                <dd className="text-dna-ivory">{CARAVAN.team.join(" · ")}</dd>
                <dt className="text-dna-titanium">Plan</dt>
                <dd className="text-dna-ivory">
                  <span className="dna-figure">{CARAVAN.steps}</span> steps
                </dd>
                <dt className="text-dna-titanium">Needs</dt>
                <dd className="text-dna-ivory">{CARAVAN.permissions.join(" · ")}</dd>
                <dt className="text-dna-titanium">Impact</dt>
                <dd className="text-dna-ivory">
                  Helped <span className="dna-figure">{CARAVAN.impact.people}</span> people in{" "}
                  <span className="dna-figure">{CARAVAN.impact.industries}</span> industries
                </dd>
              </dl>
              <div className="flex flex-wrap gap-3">
                <span className="dna-btn dna-btn-secondary cursor-not-allowed" aria-disabled="true">
                  Review before importing (preview)
                </span>
              </div>
              <p className="text-dna-xs text-dna-titanium">
                Importing shows every agent and step in plain text first, flags anything that looks like hidden instructions, and
                runs under your own permissions, supervised step by step until you trust it.
              </p>
            </div>

            <section aria-labelledby="lineage-title" className="flex flex-col gap-4">
              <h4 id="lineage-title" className="text-dna-sm font-semibold text-dna-ivory">
                Lineage: {CARAVAN.lineage.length} versions, {new Set(CARAVAN.lineage.map((l) => l.district)).size} districts
              </h4>
              <ol className="flex flex-col">
                {CARAVAN.lineage.map((step, i) => (
                  <li key={step.who} className="grid grid-cols-[1.75rem_1fr] gap-x-3">
                    <span aria-hidden="true" className="flex flex-col items-center">
                      <span className={cn("mt-1 size-3 shrink-0 rounded-full ring-1", i === 0 ? "bg-dna-ivory ring-dna-ivory" : "ring-dna-ivory")} />
                      {i < CARAVAN.lineage.length - 1 ? <span className="w-px flex-1 bg-dna-line-strong" /> : null}
                    </span>
                    <span className="flex flex-col gap-0.5 pb-5">
                      <span className="text-dna-sm text-dna-ivory">
                        {i === 0 ? "Origin · " : `Adapted · `}
                        {step.who}
                      </span>
                      <span className="text-dna-xs text-dna-titanium">{step.change}</span>
                      <span className="text-dna-xs text-dna-titanium">
                        {step.district} · <span className="dna-figure">{step.imports}</span> imports of this version
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </article>
        </div>
      </Section>

      <Section
        id="encounter"
        eyebrow="5 · An Encounter"
        title="Engines meet first. People decide."
        intro="With permission, engines compare anonymous summaries of objectives and what is working, and propose an introduction. Both people must say yes before anything about them is shown or any message can be sent. Try it: the other person is simulated."
      >
        <div className="flex flex-col gap-4">
          <SampleTag />
          <EncounterPreview />
        </div>
      </Section>

      <footer className="border-t border-dna-line-faint pt-8 text-dna-xs text-dna-titanium">
        Concept only. The plan, privacy rules and roadmap are in docs/social; no social feature is built until you approve them.
      </footer>
    </div>
  );
}
