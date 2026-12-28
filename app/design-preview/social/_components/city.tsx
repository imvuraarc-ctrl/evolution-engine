"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { NIGHT_COLORS } from "@/lib/design/tokens";
import { polar } from "@/lib/design/meridian-geometry";
import { DISTRICTS, THRESHOLD, TUNED_OBJECTIVE, TUNINGS, type District, type Tuning } from "./sample";

/**
 * The City at district level, seen from the air at dusk, with the Frequency
 * dial. Gold windows are human posts, sapphire windows are engines working
 * live in public (both sample counts). The dial dims districts that are not
 * relevant to the tuned objective; it changes nothing but this view.
 */

const W = 1200;
const H = 470;
const HORIZON = 120;
const VANISH = { x: 600, y: 70 };
const GROUND = 392;
const SLOT = W / DISTRICTS.length;
const TOWER_W = 34;
const GAP = 6;
const ROOF = { dx: 9, dy: -7 };

type Window = { x: number; y: number; tone: "gold" | "sapphire" | "dark" };

/** Deterministic window layout, so the server and browser draw the same city. */
function towersFor(district: District, index: number) {
  const width = district.towers.length * (TOWER_W + GAP) - GAP;
  const left = index * SLOT + (SLOT - width) / 2;
  const slots: { tower: number; x: number; y: number }[] = [];
  const towers = district.towers.map((height, t) => {
    const x = left + t * (TOWER_W + GAP);
    const top = GROUND - height;
    for (let row = top + 12; row < GROUND - 14; row += 16) {
      for (let col = x + 6; col <= x + TOWER_W - 12; col += 11) slots.push({ tower: t, x: col, y: row });
    }
    return { x, top, height };
  });
  // Spread lit windows evenly through the slots: gold for posts, sapphire for live work.
  const lit = district.posts + district.live;
  const step = slots.length / Math.max(lit, 1);
  const windows: Window[] = slots.map((s) => ({ x: s.x, y: s.y, tone: "dark" }));
  for (let i = 0; i < Math.min(lit, slots.length); i++) {
    const at = Math.floor(i * step + (index * 7 + i * 3) % Math.max(Math.floor(step), 1));
    windows[Math.min(at, windows.length - 1)].tone = i < district.live ? "sapphire" : "gold";
  }
  return { towers, windows, centre: left + width / 2 };
}

const CITY = DISTRICTS.map((d, i) => ({ district: d, ...towersFor(d, i) }));

/** Perspective construction lines: the Meridian grid laid on the ground, seen from the air. */
function groundLines() {
  const rays: string[] = [];
  for (let x = -1200; x <= 2400; x += 120) rays.push(`M${VANISH.x} ${VANISH.y}L${x} ${H}`);
  const rows: string[] = [];
  for (let k = 1; k <= 9; k++) {
    const y = HORIZON + (H - HORIZON) * Math.pow(k / 9, 1.8);
    rows.push(`M0 ${Math.round(y)}H${W}`);
  }
  return { rays: rays.join(""), rows: rows.join("") };
}
const LINES = groundLines();

/** The far city toward the horizon: unlit silhouettes, so the districts sit inside a much larger city. */
const FAR = (() => {
  const out: { x: number; w: number; h: number; y: number }[] = [];
  let x = 0;
  let k = 7;
  while (x < W) {
    k = (k * 37 + 11) % 101;
    const w = 14 + (k % 4) * 6;
    out.push({ x, w, h: 18 + (k % 9) * 7, y: HORIZON + 10 + (k % 3) * 8 });
    x += w + 2 + (k % 3) * 3;
  }
  return out;
})();

/** Every other district stands further away: smaller and higher up the ground. */
function depth(index: number) {
  return index % 2 === 1 ? { scale: 0.8, lift: 46 } : { scale: 1, lift: 0 };
}

/** Far districts first, so near ones are drawn over them. */
const DRAW_ORDER = CITY.map((entry, index) => ({ ...entry, index })).sort((a, b) => depth(a.index).scale - depth(b.index).scale);

export function CityPreview() {
  const [tuning, setTuning] = useState<Tuning>("off");
  const name = useId();
  const lit = DISTRICTS.filter((d) => d.relevance >= THRESHOLD[tuning]);
  const posts = DISTRICTS.reduce((n, d) => n + d.posts, 0);
  const live = DISTRICTS.reduce((n, d) => n + d.live, 0);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-[1fr_17rem]">
        {/* The skyline: decoration over the same data as the list view below. */}
        <div
          className="dna-night dna-display relative overflow-x-auto rounded-dna-card ring-1 ring-dna-line-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dna-ink"
          tabIndex={0}
          role="img"
          aria-label={`Sample City skyline: ${DISTRICTS.length} districts, ${posts} human posts as gold windows, ${live} engines working live as blue windows. ${
            tuning === "off" ? "Frequency off: every district lit." : `Frequency ${tuning}: ${lit.map((d) => d.name).join(", ")} stay lit.`
          } The same content is in the list view below.`}
        >
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full min-w-[46rem]" aria-hidden="true">
            <defs>
              <radialGradient id="city-dusk" cx="0" cy="0" r="1" gradientTransform="translate(0 0) scale(900 380)" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#ebe5d8" stopOpacity="0.1" />
                <stop offset="1" stopColor="#ebe5d8" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width={W} height={H} fill="url(#city-dusk)" />
            {/* Horizon and the construction grid on the ground. */}
            <g stroke={NIGHT_COLORS.titaniumDim} strokeWidth={1} fill="none" vectorEffect="non-scaling-stroke">
              <path d={`M0 ${HORIZON}H${W}`} strokeOpacity={0.5} />
              <path d={LINES.rows} strokeOpacity={0.24} />
              <path d={LINES.rays} strokeOpacity={0.18} clipPath="url(#below-horizon)" />
            </g>
            <clipPath id="below-horizon">
              <rect x={0} y={HORIZON} width={W} height={H - HORIZON} />
            </clipPath>
            {/* A Meridian ring on the far ground, where the light comes from. */}
            <ellipse cx={210} cy={HORIZON + 26} rx={150} ry={22} fill="none" stroke={NIGHT_COLORS.titaniumDim} strokeOpacity={0.35} />
            <g fill="#15171b" stroke={NIGHT_COLORS.lineStrong} strokeOpacity={0.35}>
              {FAR.map((b) => (
                <rect key={b.x} x={b.x} y={b.y - b.h} width={b.w} height={b.h} />
              ))}
            </g>
            {DRAW_ORDER.map(({ district, towers, windows, centre, index }) => {
              const on = district.relevance >= THRESHOLD[tuning];
              const { scale, lift } = depth(index);
              return (
                <g key={district.id} transform={`translate(${centre * (1 - scale)} ${GROUND * (1 - scale) - lift}) scale(${scale})`}>
                <g data-district={district.id} data-lit={on ? "yes" : "no"} className="transition-opacity duration-300 ease-dna" style={{ opacity: on ? 1 : 0.28 }}>
                  {towers.map((t, i) => (
                    <g key={i}>
                      {/* roof and side, lit from the top-left */}
                      <path d={`M${t.x} ${t.top}l${ROOF.dx} ${ROOF.dy}h${TOWER_W}l${-ROOF.dx} ${-ROOF.dy}z`} fill="#2a2d33" />
                      <path d={`M${t.x + TOWER_W} ${t.top}l${ROOF.dx} ${ROOF.dy}V${GROUND + ROOF.dy}l${-ROOF.dx} ${-ROOF.dy}z`} fill="#0b0c0f" />
                      <rect x={t.x} y={t.top} width={TOWER_W} height={t.height} fill="#17191e" stroke={NIGHT_COLORS.lineStrong} strokeOpacity={0.6} />
                    </g>
                  ))}
                  {windows.map((w, i) => (
                    <rect
                      key={i}
                      x={w.x}
                      y={w.y}
                      width={6}
                      height={8}
                      rx={1}
                      fill={w.tone === "gold" ? NIGHT_COLORS.gold : w.tone === "sapphire" ? NIGHT_COLORS.sapphire : "#24272d"}
                      data-window={w.tone}
                    />
                  ))}
                </g>
                {/* Labels keep one size at every distance and never fade, so every district stays readable. */}
                <text x={centre} y={GROUND + 30 / scale} textAnchor="middle" fontSize={20 / scale} className={cn("font-dna-sans font-medium", on ? "fill-dna-ink" : "fill-dna-titanium")}>
                  {district.name}
                </text>
                <text x={centre} y={GROUND + 52 / scale} textAnchor="middle" fontSize={16 / scale} className="fill-dna-titanium font-dna-mono">
                  {district.posts} posts{district.live ? ` · ${district.live} live` : ""}
                </text>
                </g>
              );
            })}
          </svg>
          <p className="pointer-events-none absolute top-3 left-4 rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ink ring-1 ring-dna-line-strong ring-inset">
            Sample city, not real people
          </p>
        </div>

        <FrequencyDial tuning={tuning} onTune={setTuning} name={name} />
      </div>

      <dl className="grid gap-3 text-dna-xs text-dna-titanium sm:grid-cols-3">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="dna-night size-2.5 rounded-[2px] bg-dna-gold" />
          <dt className="sr-only">Gold window</dt>
          <dd>Gold window: a person posted (diary, album, music, video, project)</dd>
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="dna-night size-2.5 rounded-[2px] bg-dna-sapphire" />
          <dt className="sr-only">Blue window</dt>
          <dd>Blue window: an engine working live, in public, right now</dd>
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="dna-night size-2.5 rounded-[2px] bg-[#24272d] ring-1 ring-dna-line-strong" />
          <dt className="sr-only">Dark window</dt>
          <dd>Dark window: a Room with nothing new</dd>
        </div>
      </dl>
    </div>
  );
}

const DIAL_ANGLE: Record<Tuning, number> = { off: -225, wide: -135, close: -45, exact: 45 };

export function FrequencyDial({ tuning, onTune, name }: { tuning: Tuning; onTune: (t: Tuning) => void; name: string }) {
  const C = 60;
  const R = 44;
  const ticks = Array.from({ length: 28 }, (_, i) => -225 + i * 10);
  return (
    <fieldset className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-5">
      <legend className="sr-only">Frequency dial</legend>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 120 120" className="size-24 shrink-0" aria-hidden="true">
          <circle cx={C} cy={C} r={R} fill="none" stroke={NIGHT_COLORS.lineStrong} />
          {ticks.map((deg) => {
            const [x1, y1] = polar(R - 4, deg, C);
            const [x2, y2] = polar(R + 3, deg, C);
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke={NIGHT_COLORS.titaniumDim} strokeWidth={1} />;
          })}
          {TUNINGS.map((t) => {
            const [x, y] = polar(R + 9, DIAL_ANGLE[t.id], C);
            return <circle key={t.id} cx={x} cy={y} r={2.5} fill={t.id === tuning ? NIGHT_COLORS.ink : NIGHT_COLORS.titaniumDim} />;
          })}
          <g className="transition-transform duration-300 ease-dna" style={{ transform: `rotate(${DIAL_ANGLE[tuning]}deg)`, transformOrigin: `${C}px ${C}px` }}>
            <line x1={C} y1={C} x2={C + R - 8} y2={C} stroke={NIGHT_COLORS.ink} strokeWidth={2} strokeLinecap="round" />
          </g>
          <circle cx={C} cy={C} r={5} fill={NIGHT_COLORS.ink} />
        </svg>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="dna-eyebrow">Frequency</span>
          <span className="text-dna-sm font-semibold text-dna-ink">{TUNINGS.find((t) => t.id === tuning)!.label}</span>
          <span className="text-dna-xs text-dna-titanium">{TUNINGS.find((t) => t.id === tuning)!.hint}</span>
        </div>
      </div>
      <div role="radiogroup" aria-label="Tune the City" className="grid grid-cols-4 gap-1.5">
        {TUNINGS.map((t) => (
          <label
            key={t.id}
            className={cn(
              "dna-tactile flex min-h-10 cursor-pointer items-center justify-center rounded-dna-control text-dna-xs ring-1 ring-inset has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-dna-ink",
              t.id === tuning ? "bg-dna-overlay font-semibold text-dna-ink ring-dna-ink/60" : "text-dna-titanium ring-dna-line-strong hover:text-dna-ink",
            )}
          >
            <input type="radio" name={name} value={t.id} checked={t.id === tuning} onChange={() => onTune(t.id)} className="sr-only" />
            {t.label}
          </label>
        ))}
      </div>
      <p className="text-dna-xs text-dna-titanium">
        Tuned to your shared objective <span className="text-dna-ink">“{TUNED_OBJECTIVE}”</span> (sample). Ranking is by relevance to
        your work, never popularity. Only you see your tuning.
      </p>
    </fieldset>
  );
}
