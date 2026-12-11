import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TASK_STATUSES } from "@/lib/domain/agent-tasks";
import { AGENT_ROLES, AGENT_STATUSES, ROLE_DEFINITIONS } from "@/lib/domain/agents";
import { COORDINATION_STATUSES } from "@/lib/domain/coordination";
import { DNA_COLOR_ROLES, DNA_COLORS, measuredPairs, type DnaColor } from "@/lib/design/tokens";
import { AgentsComposition, CompositionFrame, OverviewComposition } from "./_components/compositions";
import { BudgetGauge, ContextGauge, RateGauge } from "./_components/gauges";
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
import { Meridian, polar } from "./_components/meridian";
import { MotionDemo } from "./_components/motion-demo";

/**
 * /design-preview: the Design DNA v2 ("The Instrument") review page.
 * Static: it reads no database, calls no AI and is not in the navigation.
 */

const SECTIONS = [
  ["light", "Semantic light"],
  ["type", "Type voices"],
  ["materials", "Materials"],
  ["space", "Space"],
  ["motion", "Motion"],
  ["meridian", "The Meridian"],
  ["vocabulary", "Vocabulary"],
  ["gauges", "Gauges"],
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
  { title: "Body and structure", colors: ["base", "raised", "overlay", "lineFaint", "lineStrong"] },
  { title: "Text", colors: ["ivory", "titanium", "titaniumDim"] },
  { title: "Signals: each colour has one meaning", colors: ["gold", "sapphire", "amber", "oxide"] },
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
            <span className="dna-eyebrow">Design DNA v2 · The Instrument</span>
          </span>
        </div>
        <h1 className="max-w-3xl font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">
          A precision instrument for directing intelligence.
        </h1>
        <p className="max-w-2xl text-dna-sm text-dna-titanium">
          Distinctive in look, familiar in use. This page previews the proposed design language for your review. It is not
          linked from the app, uses sample data only, makes no AI or database calls, and changes no existing screen.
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
        intro="Colour carries meaning, never decoration. Gold is your authority, sapphire is a model at work, amber asks for attention, oxide is an error. Status is never colour alone: every state also has a shape and a word."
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
        title="Three voices, each with one job"
        intro="Scale ratio 1.25 on a 16px base; line heights on the 4px grid. All three fonts are under the SIL Open Font License 1.1 and served by the app itself."
      >
        <div className="grid gap-4 lg:grid-cols-3">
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
        title="Three surfaces, one light source"
        intro="Light falls from the top-left: highlights on top and left edges, shadows to the bottom-right. Smoked glass only for small overlays, never for content."
      >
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

      {/* ---------- 4. space ---------- */}
      <Section id="space" eyebrow="4 · Proportion" title="Space, radii and layout" intro="A 4px unit. Generous space (ma) by default; density only where people scan data. Layout splits 5 : 4, the same 1.25 ratio as the type.">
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
        eyebrow="5 · Motion"
        title="Motion only to communicate"
        intro="One easing, cubic-bezier(0.22, 1, 0.36, 1), no bounce. Only opacity and transform move. Ambient motion exists only while a model is working."
      >
        <MotionDemo />
      </Section>

      {/* ---------- 6. meridian ---------- */}
      <Section
        id="meridian"
        eyebrow="6 · Signature geometry"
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

      {/* ---------- 7. vocabulary ---------- */}
      <Section
        id="vocabulary"
        eyebrow="7 · Visual vocabulary"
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
        eyebrow="8 · Instrument cluster"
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

      {/* ---------- 9. compositions ---------- */}
      <Section
        id="compositions"
        eyebrow="9 · Compositions"
        title="Overview and Agents, in the new language"
        intro="Same pages, same content, same navigation order and labels as today: only the look changes. One gold action per screen. Blue only where a model is working."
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
        eyebrow="10 · Needs owner approval"
        title="Proposals, not decisions"
        intro="These would add structure or features the app does not have. They are not part of the language until you approve them."
      >
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PROPOSALS.map((p) => (
            <li key={p.title} className="flex flex-col gap-3 rounded-dna-card border border-dashed border-dna-line-strong p-6">
              <span className="w-fit rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-amber ring-1 ring-dna-amber/60 ring-inset">
                Needs owner approval
              </span>
              <span className="text-dna-sm font-semibold text-dna-ivory">{p.title}</span>
              <span className="text-dna-xs text-dna-titanium">{p.why}</span>
              {p.visual ?? null}
            </li>
          ))}
        </ul>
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

const PROPOSALS: { title: string; why: string; visual?: ReactNode }[] = [
  {
    title: "Command palette (Ctrl+K)",
    why: "Jump to any page, project or agent by typing. Faster once there is more data, but a new way to navigate.",
    visual: (
      <div className="dna-surface-overlay mt-2 flex flex-col gap-2 rounded-dna-overlay p-3 text-dna-xs" aria-hidden>
        <span className="rounded-dna-control px-3 py-2 text-dna-titanium ring-1 ring-dna-line-strong ring-inset">Go to…</span>
        <span className="px-3 text-dna-ivory">Agents · Researcher</span>
        <span className="px-3 text-dna-titanium">Projects · Community newsletter</span>
      </div>
    ),
  },
  {
    title: "Live-work strip in the top bar",
    why: "Shows a run in progress from any page, with the orbiting sapphire node. Only useful if runs become longer or run side by side.",
  },
  {
    title: "Coordination orbit map",
    why: "An alternative view: the coordinator at the centre, tasks on its ring, dependencies as chords. A new view; the list stays the default.",
    visual: (
      <div className="mt-2 flex justify-center" aria-hidden>
        <CoordinationMark status="active" tasks={["completed", "completed", "running", "queued", "pending"]} size={96} />
      </div>
    ),
  },
  {
    title: "Local-model health check",
    why: "A light request to see whether Ollama is reachable, so health could say “Reachable”. A new kind of request.",
  },
  {
    title: "Requests used this minute",
    why: "Show the rate-limit gauge live in Settings and the Lab. The server knows it; the screens do not show it yet.",
  },
  {
    title: "Ivory (light) theme",
    why: "The tokens are structured for it, but it is not built.",
  },
];
