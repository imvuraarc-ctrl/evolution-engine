import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TASK_STATUSES } from "@/lib/domain/agent-tasks";
import { AGENT_ROLES, AGENT_STATUSES, ROLE_DEFINITIONS } from "@/lib/domain/agents";
import { COORDINATION_STATUSES } from "@/lib/domain/coordination";
import { DNA_COLOR_ROLES, DNA_COLORS, measuredPairs, type DnaColor } from "@/lib/design/tokens";
import { AgentsComposition, CompositionFrame, OverviewComposition } from "./_components/compositions";
import { BudgetGauge, ContextGauge, RateGauge } from "@/components/console/gauges";
import {
  AgentIdentity,
  AgentStatusWord,
  CoordinationMark,
  CoordinationStatusWord,
  HealthMark,
  RunStatusLabel,
  TaskStatusLabel,
  type RunOutcome,
} from "./_components/marks";
import { Meridian, polar } from "@/components/console/meridian";
import { CompanionModule } from "@/components/console/companion";
import { TranslucencySwitch } from "@/components/console/translucency-switch";
import { TRANSLUCENCY, TRANSLUCENCY_LEVELS, translucencyContrast } from "@/lib/design/tokens";
import { MotionDemo } from "./_components/motion-demo";
import { StartupDemo } from "./_components/startup";

/**
 * /design-preview: the Design DNA v3 ("Console 2050") review page, built on
 * v2 ("The Instrument"), which stays visible as the comparison.
 * Static: it reads no database, calls no AI and is not in the navigation.
 */

const SECTIONS = [
  ["light", "Semantic light"],
  ["type", "Type voices"],
  ["materials", "Materials"],
  ["tactility", "Tactility"],
  ["space", "Space"],
  ["motion", "Motion"],
  ["startup", "Start-up"],
  ["meridian", "The Meridian"],
  ["companion", "Companion"],
  ["vocabulary", "Vocabulary"],
  ["gauges", "Gauges"],
  ["translucency", "Translucency"],
  ["compositions", "Compositions"],
  ["proposals", "Proposals"],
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

function Subhead({ children }: { children: ReactNode }) {
  return <h3 className="mb-4 text-dna-sm font-semibold text-dna-ivory">{children}</h3>;
}

const SWATCH_GROUPS: { title: string; colors: DnaColor[] }[] = [
  { title: "Displays: obsidian", colors: ["base", "raised", "overlay", "lineFaint", "lineStrong"] },
  { title: "Text on displays", colors: ["ivory", "titanium", "titaniumDim"] },
  { title: "Signals: each colour has one meaning", colors: ["gold", "sapphire", "amber", "oxide"] },
  { title: "Console body: ceramic", colors: ["ceramic", "ceramicRaised", "ceramicPressed", "lineOnCeramic"] },
  { title: "Text on the body", colors: ["onCeramic", "titaniumOnCeramic"] },
  { title: "Signals on the body (same meanings, deeper)", colors: ["goldOnCeramic", "sapphireOnCeramic", "amberOnCeramic", "oxideOnCeramic"] },
];

export default function DesignPreviewPage() {
  const pairs = measuredPairs();

  return (
    <div className="mx-auto flex max-w-[75rem] flex-col gap-16 px-5 py-12 sm:px-8 md:py-16">
      {/* ---------- header ---------- */}
      <header className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Meridian size={40} label="Evolution Engine mark" />
          <span className="flex flex-col leading-tight">
            <span className="text-dna-md font-semibold tracking-tight text-dna-ivory">Evolution Engine</span>
            <span className="dna-eyebrow">Design DNA v3 · Console 2050</span>
          </span>
        </div>
        <h1 className="max-w-3xl font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">
          A home console for directing intelligence.
        </h1>
        <p className="max-w-2xl text-dna-sm text-dna-titanium">
          A warm ceramic body with obsidian displays set into it: friendly hardware you want to touch, built with the
          restraint of an atelier. Distinctive in look, familiar in use. This page previews the proposed language for your
          review. It is not linked from the app, uses sample data only, makes no AI or database calls, and changes no
          existing screen.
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
          </ul>
        </nav>
      </header>

      {/* ---------- 1. light ---------- */}
      <Section
        id="light"
        eyebrow="1 · Colour"
        title="Semantic light"
        intro="Colour carries meaning, never decoration. Gold is your authority, sapphire is a model at work, amber asks for attention, oxide is an error. Status is never colour alone: every state also has a shape and a word. The ceramic body has its own deeper versions of the same four signals, so meaning never changes with the surface."
      >
        <div className="grid gap-8 lg:grid-cols-3">
          {SWATCH_GROUPS.map((group) => (
            <div key={group.title}>
              <Subhead>{group.title}</Subhead>
              <ul className="flex flex-col gap-2">
                {group.colors.map((color) => (
                  <li key={color} className="flex items-center gap-3">
                    <span className="size-10 shrink-0 rounded-dna-control ring-1 ring-dna-line-strong ring-inset" style={{ background: DNA_COLORS[color] }} />
                    <span className="min-w-0">
                      <span className="block text-dna-xs text-dna-ivory">{DNA_COLOR_ROLES[color]}</span>
                      <span className="dna-figure text-dna-xs text-dna-titanium">{DNA_COLORS[color]}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <Subhead>Measured contrast (WCAG 2.2 AA): every pair the language allows</Subhead>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pairs.map((pair) => (
              <li
                key={`${pair.fg}-${pair.bg}`}
                className="flex items-center gap-3 rounded-dna-control p-2 ring-1 ring-dna-line-faint ring-inset"
              >
                <span
                  className="flex size-12 shrink-0 items-center justify-center rounded-[6px] text-dna-md font-semibold ring-1 ring-dna-line-faint ring-inset"
                  style={{ color: DNA_COLORS[pair.fg], background: DNA_COLORS[pair.bg] }}
                  aria-hidden
                >
                  {pair.min === 3 ? <span className="block size-5 rounded-[3px] border-[1.5px] border-current" /> : "Aa"}
                </span>
                <span className="min-w-0 text-dna-xs">
                  <span className="block truncate text-dna-ivory">
                    {pair.fg} on {pair.bg}
                  </span>
                  <span className="text-dna-titanium">
                    <span className="dna-figure text-dna-ivory">{pair.ratio.toFixed(2)}:1</span> · needs {pair.min}:1 ·{" "}
                    {pair.passes ? "Pass" : "Fail"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* ---------- 2. type ---------- */}
      <Section
        id="type"
        eyebrow="2 · Typography"
        title="Four voices, each with one job"
        intro="Scale ratio 1.25 on a 16px base; line heights on the 4px grid. All four fonts are under the SIL Open Font License 1.1 and served by the app itself."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <article className="dna-surface-raised flex flex-col gap-3 rounded-dna-card p-6">
            <p className="dna-eyebrow">Interface · Instrument Sans</p>
            <p className="text-dna-md font-semibold text-dna-ivory">Queue the next three tasks</p>
            <p className="text-dna-sm text-dna-titanium">All interface text: navigation, labels, body copy and buttons.</p>
          </article>
          <article className="dna-surface-raised flex flex-col gap-3 rounded-dna-card p-6">
            <p className="dna-eyebrow">Display · Cormorant Garamond</p>
            <p className="font-dna-serif text-dna-2xl font-medium text-dna-ivory">No agents yet</p>
            <p className="text-dna-sm text-dna-titanium">Page titles, empty states, the Overview headline. Never controls or data, never below 25px.</p>
          </article>
          <article className="dna-surface-raised flex flex-col gap-3 rounded-dna-card p-6">
            <p className="dna-eyebrow">Instrument · JetBrains Mono</p>
            <p className="dna-figure text-dna-md text-dna-ivory">3,512 / 8,192 · 09.8 s</p>
            <p className="text-dna-sm text-dna-titanium">Every number and measurement: tokens, durations, counts, times, IDs. Tabular figures.</p>
          </article>
          <article className="dna-surface-raised flex flex-col gap-3 rounded-dna-card p-6">
            <p className="dna-eyebrow">Companion · Doto (dot-matrix)</p>
            <p className="dna-polymer w-fit rounded-dna-control px-3 py-1.5">
              <span className="dna-dot text-[1.125rem] leading-6 text-dna-ivory">Ready · 21,141</span>
            </p>
            <p className="text-dna-sm text-dna-titanium">
              Only in the Companion Module and the start-up ritual. Round dots, never square pixels; at least 14px.
            </p>
          </article>
        </div>
        <ol className="mt-6 flex flex-col gap-3 border-l border-dna-line-faint pl-6">
          {(
            [
              ["3xl", "48.8 / 56", "text-dna-3xl", "font-dna-serif"],
              ["2xl", "39 / 48", "text-dna-2xl", "font-dna-serif"],
              ["xl", "31.25 / 40", "text-dna-xl", "font-dna-serif"],
              ["lg", "25 / 32", "text-dna-lg", "font-dna-serif"],
              ["md", "20 / 28", "text-dna-md font-semibold", ""],
              ["sm", "16 / 24", "text-dna-sm", ""],
              ["xs", "12.8 / 20", "text-dna-xs", ""],
            ] as const
          ).map(([name, metrics, size, family]) => (
            <li key={name} className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <span className="dna-figure w-24 shrink-0 text-dna-xs text-dna-titanium">
                {name} · {metrics}
              </span>
              <span className={cn("min-w-0 text-dna-ivory", size, family)}>Directing intelligence</span>
            </li>
          ))}
        </ol>
      </Section>

      {/* ---------- 3. materials ---------- */}
      <Section
        id="materials"
        eyebrow="3 · Materials and light"
        title="Ceramic body, obsidian displays, one light source"
        intro="The frame (navigation rail, top bar, Companion Module) is the console body: warm ivory ceramic with titanium details. Content sits on obsidian displays set into it. Light falls from the top-left everywhere: highlights on top and left edges, shadows to the bottom-right. Smoked glass only for small overlays, never for content."
      >
        <div className="dna-ceramic mb-4 grid gap-4 rounded-dna-body p-4 md:grid-cols-[3fr_2fr] md:p-5">
          <div className="dna-display flex min-h-44 flex-col justify-end gap-1 p-6">
            <span className="text-dna-sm font-semibold text-dna-ivory">Display</span>
            <span className="text-dna-xs text-dna-titanium">
              Obsidian set into the body: the recess is shadowed on its top-left inner edge and lit on the bottom-right.
            </span>
          </div>
          <div className="flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-dna-sm font-semibold text-dna-on-ceramic">Ceramic</span>
              <span className="text-dna-xs text-dna-titanium-on-ceramic">
                Warm off-white body, brighter towards the light, with a titanium hairline. Frame only, never content.
              </span>
            </div>
            <div className="dna-polymer flex flex-col gap-1 rounded-dna-card p-4">
              <span className="text-dna-sm font-semibold text-dna-ivory">Smoked polymer</span>
              <span className="text-dna-xs text-dna-titanium">The Companion window: translucent dark polymer in the ceramic.</span>
            </div>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex min-h-40 flex-col justify-end gap-1 rounded-dna-card p-6 ring-1 ring-dna-line-faint ring-inset">
            <span className="text-dna-sm font-semibold text-dna-ivory">Base</span>
            <span className="text-dna-xs text-dna-titanium">Obsidian with a faint top-left light and 2.5% grain.</span>
          </div>
          <div className="dna-surface-raised flex min-h-40 flex-col justify-end gap-1 rounded-dna-card p-6">
            <span className="text-dna-sm font-semibold text-dna-ivory">Raised</span>
            <span className="text-dna-xs text-dna-titanium">Hairline edge, top-left highlight, tonal gradient: brushed titanium.</span>
          </div>
          <div className="relative flex min-h-40 flex-col justify-end rounded-dna-card p-6 ring-1 ring-dna-line-faint ring-inset">
            <span className="text-dna-xs text-dna-titanium-dim" aria-hidden>
              Content underneath · Content underneath · Content underneath
            </span>
            <div className="dna-surface-overlay absolute top-5 right-5 left-10 flex flex-col gap-1 rounded-dna-overlay p-4">
              <span className="text-dna-sm font-semibold text-dna-ivory">Overlay</span>
              <span className="text-dna-xs text-dna-titanium">Smoked glass: menus, dialogs, popovers.</span>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------- tactility ---------- */}
      <Section
        id="tactility"
        eyebrow="4 · Tactility"
        title="Controls you want to press"
        intro="Every control sits slightly proud of its surface with a soft shadow to the bottom-right. Pressing pushes it 1px into the surface, towards that shadow, and the shadow fades: 120ms, opacity and transform only, no bounce. Focus is a crisp 2px ring: ivory on displays, graphite on ceramic."
      >
        <StateMatrix />
      </Section>

      {/* ---------- 4. space ---------- */}
      <Section id="space" eyebrow="5 · Proportion" title="Space, radii and layout" intro="A 4px unit. Generous space (ma) by default; density only where people scan data. Layout splits 5 : 4, the same 1.25 ratio as the type.">
        <div className="grid gap-8 lg:grid-cols-[5fr_4fr]">
          <ul className="flex flex-col gap-2" aria-label="Spacing scale">
            {[4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96].map((px) => (
              <li key={px} className="flex items-center gap-4">
                <span className="dna-figure w-12 shrink-0 text-right text-dna-xs text-dna-titanium">{px}px</span>
                <span className="h-2 rounded-sm bg-dna-titanium-dim" style={{ width: px * 2.5 }} />
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap gap-4">
              {(
                [
                  ["tag", 4],
                  ["control", 8],
                  ["card", 12],
                  ["overlay", 16],
                ] as const
              ).map(([name, r]) => (
                <span key={name} className="flex flex-col items-center gap-2">
                  <span className="size-16 ring-1 ring-dna-line-strong ring-inset" style={{ borderRadius: r }} />
                  <span className="text-dna-xs text-dna-titanium">
                    {name} · <span className="dna-figure">{r}px</span>
                  </span>
                </span>
              ))}
            </div>
            <div className="flex h-24 gap-2" aria-label="Layout split 5 to 4">
              <span className="flex flex-[5] items-center justify-center rounded-dna-control text-dna-xs text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
                5
              </span>
              <span className="flex flex-[4] items-center justify-center rounded-dna-control text-dna-xs text-dna-titanium ring-1 ring-dna-line-strong ring-inset">
                4
              </span>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------- 5. motion ---------- */}
      <Section
        id="motion"
        eyebrow="6 · Motion"
        title="Motion only to communicate"
        intro="One easing, cubic-bezier(0.22, 1, 0.36, 1), no bounce. Only opacity and transform move. Ambient motion exists only while a model is working."
      >
        <MotionDemo />
      </Section>

      {/* ---------- start-up ---------- */}
      <Section
        id="startup"
        eyebrow="7 · Start-up ritual"
        title="Switching on feels like an event"
        intro="On the first load in a browser session, the Meridian assembles while the app runs the checks it can really perform: database reachable, AI provider configured, and, for a local model, whether it answers. It takes about a second, never longer than the checks, and a click or any key skips it. A failed check is said plainly and the app carries on. No sound."
      >
        <StartupDemo />
      </Section>

      {/* ---------- 6. meridian ---------- */}
      <Section
        id="meridian"
        eyebrow="8 · Signature geometry"
        title="The Meridian"
        intro="A precise ring with tick marks, a centre point and one node on the ring at the top-left, where the light comes from. It is the logo, the agent identity, the coordination graph and the gauges."
      >
        <div className="grid gap-8 lg:grid-cols-[4fr_5fr]">
          <figure className="dna-surface-raised flex flex-col items-center gap-4 rounded-dna-card p-6">
            <div className="relative size-60">
            <svg width={240} height={240} viewBox="0 0 48 48" fill="none" className="absolute inset-0" role="img" aria-label="Construction of the Meridian on a 48-unit grid">
              {Array.from({ length: 13 }, (_, i) => (
                <g key={i} stroke="var(--color-dna-line-faint)" strokeWidth={0.5} vectorEffect="non-scaling-stroke">
                  <line x1={i * 4} y1={0} x2={i * 4} y2={48} vectorEffect="non-scaling-stroke" />
                  <line x1={0} y1={i * 4} x2={48} y2={i * 4} vectorEffect="non-scaling-stroke" />
                </g>
              ))}
              <circle cx={24} cy={24} r={21} stroke="var(--color-dna-titanium-dim)" strokeDasharray="1 1.5" strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
              <line x1={24} y1={24} x2={polar(16, -135)[0]} y2={polar(16, -135)[1]} stroke="var(--color-dna-titanium-dim)" strokeDasharray="1 1" strokeWidth={0.75} vectorEffect="non-scaling-stroke" />
            </svg>
            <Meridian size={240} className="absolute inset-0" />
            </div>
            <figcaption className="text-center text-dna-xs text-dna-titanium">
              48-unit grid · ring <span className="dna-figure">r16</span> · ticks <span className="dna-figure">r19–21</span> (cardinals{" "}
              <span className="dna-figure">r18.5–22</span>) · node <span className="dna-figure">r3.5</span> at{" "}
              <span className="dna-figure">−135°</span> · centre <span className="dna-figure">r1.75</span>
            </figcaption>
          </figure>
          <div className="flex flex-col gap-8">
            <div>
              <Subhead>Sizes: ticks drop below 32px; it stays legible at 16px</Subhead>
              <ul className="flex flex-wrap items-end gap-6">
                {[16, 24, 32, 48, 96].map((size) => (
                  <li key={size} className="flex flex-col items-center gap-2">
                    <Meridian size={size} />
                    <span className="dna-figure text-dna-xs text-dna-titanium">{size}px</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <Subhead>Agent identity: the node&apos;s angle is fixed per role (the role is always written too)</Subhead>
              <ul className="grid grid-cols-4 gap-4 sm:grid-cols-8">
                {AGENT_ROLES.map((role) => (
                  <li key={role} className="flex flex-col items-center gap-2 text-center">
                    <AgentIdentity role={role} status="active" size={40} />
                    <span className="text-dna-xs text-dna-titanium">{ROLE_DEFINITIONS[role].label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </Section>

      {/* ---------- companion ---------- */}
      <Section
        id="companion"
        eyebrow="9 · Companion Module"
        title="A small screen that shows your state"
        intro="Always present at the foot of the navigation rail, like a companion screen on the console body. It opens and closes, works with the keyboard, and every value has a sentence for screen readers. A value the app does not have is left out, never replaced by a placeholder."
      >
        <div className="grid gap-6 lg:grid-cols-[5fr_4fr]">
          <div className="dna-ceramic grid gap-4 rounded-dna-body p-4 sm:grid-cols-3 sm:p-5">
            <figure className="flex flex-col gap-2">
              <CompanionModule sample
                state={{ context: { input: 2_310, window: 8_192 }, budget: { used: 21_141, limit: 300_000 }, model: { name: "qwen2.5:3b", reachable: true } }}
              />
              <figcaption className="text-dna-xs text-dna-titanium-on-ceramic">Nothing running</figcaption>
            </figure>
            <figure className="flex flex-col gap-2">
              <CompanionModule sample
                state={{
                  running: { agent: "Researcher", elapsed: "00:14" },
                  context: { input: 5_980, window: 8_192 },
                  budget: { used: 258_900, limit: 300_000 },
                  model: { name: "qwen2.5:3b", reachable: true },
                }}
              />
              <figcaption className="text-dna-xs text-dna-titanium-on-ceramic">A run in progress; budget near its limit</figcaption>
            </figure>
            <figure className="flex flex-col gap-2">
              <CompanionModule sample state={{ budget: { used: 0, limit: 300_000 }, model: { name: "claude-sonnet-5-5" } }} />
              <figcaption className="text-dna-xs text-dna-titanium-on-ceramic">
                Fresh workspace, cloud model: no AI call yet and no reachability check, so those rows are absent
              </figcaption>
            </figure>
          </div>
          <article className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-6">
            <Subhead>What it shows in rollout: real data only</Subhead>
            <dl className="grid gap-3 text-dna-xs">
              {COMPANION_SPEC.map(([what, source]) => (
                <div key={what} className="grid gap-1 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="font-medium text-dna-ivory">{what}</dt>
                  <dd className="text-dna-titanium">{source}</dd>
                </div>
              ))}
            </dl>
            <p className="text-dna-xs text-dna-titanium-dim">
              Reserved, shown as nothing until it exists: a slot for future integrations (the console&apos;s &quot;connected&quot;
              promise).
            </p>
          </article>
        </div>
      </Section>

      {/* ---------- 7. vocabulary ---------- */}
      <Section
        id="vocabulary"
        eyebrow="10 · Visual vocabulary"
        title="Every real state, and only real states"
        intro="Each state has a shape, a colour and a word, using the exact statuses in the code. Memory, learning, integrations and autonomy levels have no data yet, so they are not drawn."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="dna-surface-raised rounded-dna-card p-6">
            <Subhead>Agent</Subhead>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {AGENT_STATUSES.map((status) => (
                <li key={status} className="flex flex-col items-center gap-2">
                  <AgentIdentity role="researcher" status={status} />
                  <AgentStatusWord status={status} />
                </li>
              ))}
              <li className="flex flex-col items-center gap-2">
                <AgentIdentity role="researcher" status="active" running />
                <AgentStatusWord status="active" running />
              </li>
            </ul>
            <ul className="mt-6 flex flex-col gap-2 text-dna-xs text-dna-titanium">
              <li><span className="text-dna-ivory">Active:</span> solid ring; the node sits at the role&apos;s angle.</li>
              <li><span className="text-dna-ivory">Inactive:</span> dashed ring; it cannot run until you reactivate it.</li>
              <li><span className="text-dna-ivory">Archived:</span> ring only, no node: out of service, kept for history.</li>
              <li><span className="text-dna-ivory">Running:</span> the node turns sapphire and orbits while its run is in progress.</li>
            </ul>
          </article>

          <article className="dna-surface-raised rounded-dna-card p-6">
            <Subhead>Task</Subhead>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {TASK_STATUSES.map((status) => (
                <li key={status}>
                  <TaskStatusLabel status={status} />
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-col gap-0 text-dna-xs" aria-label="Dependency example">
              <div className="flex items-center gap-3">
                <TaskStatusLabel status="completed" className="w-28 shrink-0" />
                <span className="text-dna-ivory">Research newsletter tools</span>
              </div>
              <span className="ml-[5px] h-4 w-px bg-dna-line-strong" aria-hidden />
              <div className="flex items-center gap-3">
                <TaskStatusLabel status="queued" className="w-28 shrink-0" />
                <span className="min-w-0 text-dna-ivory">
                  Plan the first issue <span className="text-dna-titanium">· After: Research newsletter tools</span>
                </span>
              </div>
              <span className="ml-[5px] h-4 w-px bg-dna-line-strong" aria-hidden />
              <div className="flex items-center gap-3">
                <TaskStatusLabel status="pending" className="w-28 shrink-0" />
                <span className="min-w-0 text-dna-ivory">
                  Write the first issue <span className="font-medium text-dna-amber">· Waiting for: Plan the first issue</span>
                </span>
              </div>
            </div>
            <p className="mt-4 text-dna-xs text-dna-titanium">
              Priority is text: <span className="dna-figure font-semibold text-dna-ivory">URGENT</span> ·{" "}
              <span className="dna-figure text-dna-ivory">HIGH</span> · <span className="dna-figure">MEDIUM</span> ·{" "}
              <span className="dna-figure">LOW</span>. Attempts read <span className="dna-figure text-dna-ivory">2/3</span>.
            </p>
          </article>

          <article className="dna-surface-raised rounded-dna-card p-6">
            <Subhead>Coordination</Subhead>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              {COORDINATION_STATUSES.map((status) => (
                <li key={status} className="flex flex-col items-center gap-2 text-center">
                  <CoordinationMark
                    status={status}
                    tasks={status === "completed" ? ["completed", "completed", "completed"] : status === "active" ? ["completed", "running", "queued"] : ["pending", "pending", "pending"]}
                  />
                  <CoordinationStatusWord status={status} />
                </li>
              ))}
            </ul>
          </article>

          <article className="dna-surface-raised rounded-dna-card p-6">
            <Subhead>Run</Subhead>
            <ul className="flex flex-col gap-3">
              {(
                [
                  ["running", "elapsed 00:14", ""],
                  ["succeeded", "9.8 s · 1,204 / 388 tokens", ""],
                  ["failed", "2.1 s", "The AI provider returned an error."],
                  ["interrupted", "7 min", "The run took longer than allowed. You can retry it."],
                ] as [RunOutcome, string, string][]
              ).map(([outcome, figures, note]) => (
                <li key={outcome} className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="w-28 shrink-0">
                      <RunStatusLabel outcome={outcome} />
                    </span>
                    <span className="dna-figure text-dna-xs text-dna-titanium">{figures}</span>
                  </span>
                  {note ? <span className="text-dna-xs text-dna-oxide">{note}</span> : null}
                </li>
              ))}
            </ul>
          </article>

          <article className="dna-surface-raised rounded-dna-card p-6 lg:col-span-2">
            <Subhead>System health: only what the app can know today</Subhead>
            <ul className="grid gap-4 md:grid-cols-3">
              <li className="flex flex-col gap-1 text-dna-xs">
                <span className="flex items-center gap-2 font-medium text-dna-ivory">
                  <HealthMark state="ready" /> Ready
                </span>
                <span className="text-dna-titanium">
                  Local model · <span className="dna-figure">qwen2.5:3b</span> · <span className="dna-figure">8,192</span>-token context
                </span>
              </li>
              <li className="flex flex-col gap-1 text-dna-xs">
                <span className="flex items-center gap-2 font-medium text-dna-amber">
                  <HealthMark state="needs_setup" /> Needs setup
                </span>
                <span className="text-dna-titanium">
                  Missing: <span className="dna-figure">ANTHROPIC_API_KEY</span>
                </span>
              </li>
              <li className="flex flex-col gap-1 text-dna-xs">
                <span className="flex items-center gap-2 font-medium text-dna-oxide">
                  <HealthMark state="issue" /> Setting problem
                </span>
                <span className="text-dna-titanium">The selected provider is not one the app knows.</span>
              </li>
            </ul>
            <p className="mt-4 text-dna-xs text-dna-titanium-dim">
              Not shown, because the app cannot know it today: whether the local model is reachable, and provider latency.
            </p>
          </article>
        </div>
      </Section>

      {/* ---------- 8. gauges ---------- */}
      <Section
        id="gauges"
        eyebrow="11 · Instrument cluster"
        title="Gauges"
        intro="The Meridian becomes a dial: its ticks are the scale, the arc is the reading. Numbers are always written too."
      >
        <div className="grid gap-4 lg:grid-cols-[5fr_4fr]">
          <article className="dna-surface-raised rounded-dna-card p-6">
            <Subhead>Context window (from the budget diagnostics)</Subhead>
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <li>
                <ContextGauge reading={{ window: 8192, input: 2_310, reply: 2_048 }} />
              </li>
              <li>
                <ContextGauge reading={{ window: 8192, input: 5_980, reply: 1_536, shortened: true }} />
              </li>
              <li>
                <ContextGauge reading={{ window: 3072, input: 2_655, reply: null }} />
              </li>
            </ul>
            <p className="mt-4 text-dna-xs text-dna-titanium">
              Ivory: input. Hatched: reply room. Amber tick: where content was shortened. Oxide: refused before sending.
            </p>
          </article>
          <div className="flex flex-col gap-4">
            <article className="dna-surface-raised rounded-dna-card p-6">
              <Subhead>AI requests per minute (limit 8)</Subhead>
              <ul className="flex flex-col gap-4">
                <li>
                  <RateGauge used={2} />
                </li>
                <li>
                  <RateGauge used={7} />
                </li>
                <li>
                  <RateGauge used={8} />
                </li>
              </ul>
            </article>
            <article className="dna-surface-raised rounded-dna-card p-6">
              <Subhead>Daily token budget</Subhead>
              <ul className="flex flex-col gap-5">
                <li>
                  <BudgetGauge used={128_400} limit={300_000} />
                </li>
                <li>
                  <BudgetGauge used={258_900} limit={300_000} />
                </li>
                <li>
                  <BudgetGauge used={300_000} limit={300_000} />
                </li>
              </ul>
            </article>
          </div>
        </div>
      </Section>

      {/* ---------- translucency ---------- */}
      <Section
        id="translucency"
        eyebrow="11a · Translucency"
        title="Frosted ceramic, smoked obsidian"
        intro="The frame is frosted, translucent ceramic polymer and the displays are smoked obsidian, over a quiet environment drawn from the Meridian's construction. While AI work is really in progress, sapphire light glows through the material from behind. Choose a level and look at the compositions below; the same switch is on the real Settings page."
      >
        <div className="flex flex-col gap-8">
          <TranslucencySwitch legend="Translucency level (saved in this browser)" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-dna-xs">
              <caption className="mb-3 text-left text-dna-xs text-dna-titanium">
                Opacity of each surface, and the weakest text contrast on it in the worst case: the lightest and darkest points of the
                environment, the glow at its brightest, and (top bar) dark content scrolling underneath. Every text colour must reach 4.5:1.
              </caption>
              <thead className="text-dna-titanium">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-medium">Level</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Rail</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Top bar</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Display</th>
                  <th scope="col" className="py-2 pr-4 font-medium">Blur</th>
                  <th scope="col" className="py-2 font-medium">Environment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dna-line-faint text-dna-ivory">
                {TRANSLUCENCY_LEVELS.map((level) => {
                  const t = TRANSLUCENCY[level];
                  const worst = (surface: "rail" | "topBar" | "display") =>
                    Math.min(...translucencyContrast(level).filter((m) => m.surface === surface).map((m) => m.worst)).toFixed(2);
                  return (
                    <tr key={level}>
                      <th scope="row" className="py-2 pr-4 font-medium capitalize">{level}</th>
                      <td className="dna-figure py-2 pr-4">{t.rail} · {worst("rail")}:1</td>
                      <td className="dna-figure py-2 pr-4">{t.topBar} · {worst("topBar")}:1</td>
                      <td className="dna-figure py-2 pr-4">{t.display} · {worst("display")}:1</td>
                      <td className="dna-figure py-2 pr-4">{t.blurPx}px</td>
                      <td className="dna-figure py-2">{Math.round(t.environment * 100)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="max-w-2xl text-dna-xs text-dna-titanium">
            The glow is sample-only here: the Agents composition below has a sample run in progress, so it glows; the Overview
            sample has none. In the app it follows real runs and Lab replies. Reduced transparency, forced colours and browsers
            without frosting get solid surfaces; reduced motion gets a still tint instead of the breathing glow.
          </p>
        </div>
      </Section>

      {/* ---------- 9. compositions ---------- */}
      <Section
        id="compositions"
        eyebrow="12 · Compositions"
        title="Overview and Agents, on the console"
        intro="Same pages, same content, same navigation order and labels as today: only the look changes, plus one marked proposal on the Overview. One gold action per screen. Blue only where a model is working: the Agents sample has a run in progress, the Overview sample has none."
      >
        <div className="flex flex-col gap-12">
          <CompositionFrame title="Overview" page="Overview">
            <OverviewComposition />
          </CompositionFrame>
          <CompositionFrame title="Agents · Headquarters" page="Agents">
            <AgentsComposition />
          </CompositionFrame>
        </div>
      </Section>

      {/* ---------- 10. proposals ---------- */}
      <Section
        id="proposals"
        eyebrow="13 · Decisions and proposals"
        title="Your decisions, and what still needs one"
        intro="Approved items are built during rollout, not here. Everything marked “Needs owner approval” would add structure or behaviour the app does not have, and is not part of the language until you approve it."
      >
        <div className="flex flex-col gap-10">
          {PROPOSAL_GROUPS.map((group) => (
            <div key={group.status}>
              <Subhead>{group.status}</Subhead>
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {group.items.map((p) => (
                  <li
                    key={p.title}
                    className={cn(
                      "flex flex-col gap-3 rounded-dna-card p-6",
                      group.open ? "border border-dashed border-dna-line-strong" : "ring-1 ring-dna-line-faint ring-inset",
                    )}
                  >
                    <span
                      className={cn(
                        "w-fit rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium ring-1 ring-inset",
                        group.open ? "text-dna-amber ring-dna-amber/60" : "text-dna-titanium ring-dna-line-strong",
                      )}
                    >
                      {group.tag}
                    </span>
                    <span className="text-dna-sm font-semibold text-dna-ivory">{p.title}</span>
                    <span className="text-dna-xs text-dna-titanium">{p.why}</span>
                    {p.visual ?? null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <Subhead>Comparison: the v2 full-obsidian frame (no ceramic body)</Subhead>
            <p className="mb-4 max-w-2xl text-dna-xs text-dna-titanium">
              The same Overview with the whole frame in obsidian, as in v2 “The Instrument”. Kept so you can compare the two
              directions side by side; it has no Companion Module and no destination tiles.
            </p>
            <CompositionFrame title="Overview · v2 full obsidian" page="Overview (v2 comparison)" variant="obsidian">
              <OverviewComposition variant="obsidian" />
            </CompositionFrame>
          </div>
        </div>
      </Section>

      <footer className="flex flex-col gap-2 border-t border-dna-line-faint pt-8 text-dna-xs text-dna-titanium">
        <span>
          Spec: <span className="dna-figure text-dna-ivory">docs/design/design-language.md</span> · Brief:{" "}
          <span className="dna-figure text-dna-ivory">docs/design/2040-design-brief.md</span>
        </span>
        <span>Reserved for later phases, deliberately not drawn: memory, learning, integrations, autonomy levels, money budgets.</span>
      </footer>
    </div>
  );
}

/** The state matrix: every control, every state, on both surfaces. */
function StateMatrix() {
  const states = [
    ["Rest", {}],
    ["Hover", { "data-hover": "true" }],
    ["Pressed", { "data-pressed": "true" }],
    ["Focus", { "data-focus": "true" }],
    ["Disabled", { "aria-disabled": "true" }],
  ] as const;
  const controls = [
    { name: "Primary (gold) on a display", className: "dna-btn dna-btn-primary", surface: "display", label: "Approve plan" },
    { name: "Secondary on a display", className: "dna-btn dna-btn-secondary", surface: "display", label: "View objectives" },
    { name: "Control on the ceramic body", className: "dna-btn dna-btn-ceramic", surface: "ceramic", label: "Menu" },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-y-3 text-left text-dna-xs">
          <caption className="sr-only">Every state of each control, pinned for this picture</caption>
          <thead>
            <tr>
              <th scope="col" className="w-48 pr-4 font-medium text-dna-titanium">
                Control
              </th>
              {states.map(([state]) => (
                <th key={state} scope="col" className="font-medium text-dna-titanium">
                  {state}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {controls.map((control) => (
              <tr key={control.name}>
                <th scope="row" className="pr-4 align-middle font-medium text-dna-ivory">
                  {control.name}
                </th>
                {states.map(([state, attrs]) => (
                  <td key={state} className="align-middle">
                    <span
                      className={cn(
                        "inline-flex rounded-dna-card p-3",
                        control.surface === "ceramic" ? "dna-ceramic" : "dna-display rounded-dna-card",
                      )}
                    >
                      <span className={control.className} {...attrs} aria-hidden>
                        {control.label}
                      </span>
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-dna-xs text-dna-titanium">Try them (they do nothing else):</span>
        <span className="dna-display inline-flex flex-wrap gap-3 rounded-dna-card p-3">
          <button type="button" className="dna-btn dna-btn-primary">
            Approve plan
          </button>
          <button type="button" className="dna-btn dna-btn-secondary">
            View objectives
          </button>
          <button type="button" className="dna-btn dna-btn-secondary" disabled>
            Disabled
          </button>
        </span>
        <span className="dna-ceramic inline-flex flex-wrap gap-3 rounded-dna-card p-3">
          <button type="button" className="dna-btn dna-btn-ceramic">
            Menu
          </button>
          <button type="button" className="dna-btn dna-btn-ceramic" disabled>
            Disabled
          </button>
        </span>
      </div>
    </div>
  );
}

const COMPANION_SPEC: [string, string][] = [
  ["Running now", "The agent run in progress, from the runs table; the Meridian orbits in sapphire only while it lasts. Nothing running reads “Ready”."],
  ["Context", "The last AI call's input tokens against the context window, from its stored budget diagnostics. Absent until the first call."],
  ["Today", "Tokens used today against the daily budget, from the usage the server already counts."],
  ["Model", "The configured model's name. “Ready” or “Offline” only for a local model, from the real start-up check; never for a cloud model the app cannot check without a paid call."],
];

type Proposal = { title: string; why: string; visual?: ReactNode };

const PROPOSAL_GROUPS: { status: string; tag: string; open: boolean; items: Proposal[] }[] = [
  {
    status: "Needs owner approval (new in v3)",
    tag: "Needs owner approval",
    open: true,
    items: [
      {
        title: "Overview as a Home screen",
        why: "Six big destination tiles, each with one real fact, replace the three statistics tiles (the Overview composition shows it). Same destinations as the navigation; nothing added or removed, but the page's structure changes.",
      },
      {
        title: "Optional interface sounds",
        why: "Soft, short sounds for press, approve and start-up. Off by default, with a setting to turn them on. Not built and not designed yet.",
      },
      {
        title: "Ceramic body or full obsidian",
        why: "The direction itself: the console body (this page) or v2's all-obsidian frame (compared below).",
      },
    ],
  },
  {
    status: "Approved: built during rollout",
    tag: "Approved for rollout",
    open: false,
    items: [
      { title: "One gold button on the Overview", why: "“New project” stays gold; “Open Evolution Lab” becomes a secondary button." },
      { title: "New Evolution Lab icon", why: "A ring with a centre point replaces the stock sparkle." },
      { title: "Requests used this minute", why: "The rate-limit gauge, live on Settings. The server already counts it." },
    ],
  },
  {
    status: "Deferred until you review v3",
    tag: "Deferred",
    open: false,
    items: [
      {
        title: "Command palette (Ctrl+K)",
        why: "Jump to any page, project or agent by typing. A new way to navigate.",
        visual: (
          <div className="dna-surface-overlay mt-2 flex flex-col gap-2 rounded-dna-overlay p-3 text-dna-xs" aria-hidden>
            <span className="rounded-dna-control px-3 py-2 text-dna-titanium ring-1 ring-dna-line-strong ring-inset">Go to…</span>
            <span className="px-3 text-dna-ivory">Agents · Researcher</span>
            <span className="px-3 text-dna-titanium">Projects · Community newsletter</span>
          </div>
        ),
      },
      {
        title: "Coordination orbit map",
        why: "The coordinator at the centre, tasks on its ring. A new view; the list stays the default.",
        visual: (
          <div className="mt-2 flex justify-center" aria-hidden>
            <CoordinationMark status="active" tasks={["completed", "completed", "running", "queued", "pending"]} size={96} />
          </div>
        ),
      },
      { title: "Ivory (light) theme", why: "Later. The tokens stay structured for it; not built." },
    ],
  },
  {
    status: "Folded into v3 (no separate decision)",
    tag: "Part of v3",
    open: false,
    items: [
      { title: "Live-work strip in the top bar", why: "Replaced by the Companion Module, which shows a run in progress from every page." },
      { title: "Local-model health check", why: "Becomes the start-up ritual's “local model answers” check, built in rollout if you approve v3." },
    ],
  },
];
