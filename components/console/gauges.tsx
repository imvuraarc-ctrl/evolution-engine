import { cn } from "@/lib/cn";
import { arcPath, polar } from "@/components/console/meridian";

/**
 * Instrument gauges built on the Meridian: the ring becomes a dial, the
 * ticks are the scale, the arc is the measured value. Values are always
 * also written as numbers (mono) and a word.
 */

const fmt = (n: number) => n.toLocaleString("en");

/* ---------------- context window ---------------- */

export type ContextReading = {
  window: number;
  /** Estimated input tokens. */
  input: number;
  /** Reply tokens allowed; null when the request was refused. */
  reply: number | null;
  shortened?: boolean;
};

const START = 135;
const SWEEP = 270;
const toAngle = (fraction: number) => START + SWEEP * Math.min(Math.max(fraction, 0), 1);

/** 270° dial: ivory = input, hatched titanium = reply room, the rest free. */
export function ContextGauge({ reading, size = 132 }: { reading: ContextReading; size?: number }) {
  const { window, input, reply, shortened } = reading;
  const refused = reply === null;
  const inputEnd = toAngle(input / window);
  const replyEnd = refused ? inputEnd : toAngle((input + reply) / window);
  const state = refused ? "Not sent: too large" : shortened ? "Shortened to fit" : "Fits";
  const summary = refused
    ? `Context: needs about ${fmt(input)} tokens, more than the ${fmt(window)}-token window. Not sent.`
    : `Context: about ${fmt(input)} of ${fmt(window)} tokens used, ${fmt(reply)} reserved for the reply${shortened ? "; shortened to fit" : ""}.`;

  return (
    <figure className="flex flex-col items-center gap-3" aria-label={summary} role="img">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const [x0, y0] = polar(20.5, toAngle(f));
            const [x1, y1] = polar(22.5, toAngle(f));
            return <line key={f} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--color-dna-titanium)" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
          })}
          <path d={arcPath(17, START, START + SWEEP)} stroke="var(--color-dna-line-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {refused ? (
            <path d={arcPath(17, START, START + SWEEP)} stroke="var(--color-dna-oxide)" strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          ) : (
            <>
              <path d={arcPath(17, START, inputEnd)} stroke="var(--color-dna-ivory)" strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
              <path d={arcPath(17, inputEnd + 2, replyEnd)} stroke="var(--color-dna-titanium)" strokeWidth={3} strokeDasharray="1.2 1.4" vectorEffect="non-scaling-stroke" />
            </>
          )}
          {shortened && !refused ? (
            <line {...line(inputEnd, 14, 20)} stroke="var(--color-dna-amber)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
          <span className={cn("dna-figure text-dna-sm font-medium", refused ? "text-dna-oxide" : "text-dna-ivory")}>{fmt(input)}</span>
          <span className="dna-figure text-dna-xs text-dna-titanium">/ {fmt(window)}</span>
        </div>
      </div>
      <figcaption className="flex flex-col items-center gap-1 text-dna-xs" aria-hidden>
        <span className={cn("font-medium", refused ? "text-dna-oxide" : shortened ? "text-dna-amber" : "text-dna-ivory")}>{state}</span>
        <span className="dna-figure text-dna-titanium">{refused ? "reply · none" : `reply room · ${fmt(reply)}`}</span>
      </figcaption>
    </figure>
  );
}

function line(angle: number, r0: number, r1: number) {
  const [x1, y1] = polar(r0, angle);
  const [x2, y2] = polar(r1, angle);
  return { x1, y1, x2, y2 };
}

/** Compact context bar for run rows: input (ivory) then reply room (hatched). */
export function ContextBar({ reading }: { reading: ContextReading }) {
  const { window, input, reply, shortened } = reading;
  const refused = reply === null;
  const inputPct = Math.min(100, (input / window) * 100);
  const replyPct = refused ? 0 : Math.min(100 - inputPct, (reply / window) * 100);
  return (
    <span className="flex min-w-0 items-center gap-2" role="img" aria-label={`Context ${fmt(input)} of ${fmt(window)} tokens${shortened ? ", shortened" : ""}`}>
      <span className="relative h-1.5 w-20 shrink-0 overflow-hidden rounded-full ring-1 ring-dna-line-strong ring-inset">
        <span
          className={cn("absolute inset-y-0 left-0", refused ? "bg-dna-oxide" : "bg-dna-ivory")}
          style={{ width: `${refused ? 100 : inputPct}%` }}
        />
        <span
          className="absolute inset-y-0 bg-[repeating-linear-gradient(90deg,var(--color-dna-titanium)_0_2px,transparent_2px_4px)]"
          style={{ left: `${inputPct}%`, width: `${replyPct}%` }}
        />
      </span>
      <span className="dna-figure truncate text-dna-xs text-dna-titanium">
        {fmt(input)}/{fmt(window)}
      </span>
      {shortened ? <span className="text-dna-xs font-medium text-dna-amber">Shortened</span> : null}
    </span>
  );
}

/* ---------------- rate limit ---------------- */

/** Eight ticks around a small ring, one per request allowed per minute. */
export function RateGauge({ used, limit = 8 }: { used: number; limit?: number }) {
  const left = Math.max(0, limit - used);
  const attention = left <= 1;
  const word = left === 0 ? "Limit reached: wait a moment" : left === 1 ? "1 left this minute" : `${left} left this minute`;
  return (
    <div className="flex items-center gap-4" role="img" aria-label={`${used} of ${limit} AI requests used this minute. ${word}.`}>
      <svg width={56} height={56} viewBox="0 0 48 48" fill="none" aria-hidden className="shrink-0">
        <circle cx={24} cy={24} r={11} stroke="var(--color-dna-line-strong)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <circle cx={24} cy={24} r={1.75} fill="var(--color-dna-titanium)" />
        {Array.from({ length: limit }, (_, i) => {
          const deg = -90 + (i * 360) / limit;
          const filled = i < used;
          return (
            <line
              key={i}
              {...line(deg, 15, 19.5)}
              stroke={filled ? (attention ? "var(--color-dna-amber)" : "var(--color-dna-ivory)") : "var(--color-dna-line-strong)"}
              strokeWidth={filled ? 3 : 1.25}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      <div className="flex flex-col" aria-hidden>
        <span className="dna-figure text-dna-sm text-dna-ivory">
          {used} / {limit}
        </span>
        <span className={cn("text-dna-xs", attention ? "font-medium text-dna-amber" : "text-dna-titanium")}>{word}</span>
      </div>
    </div>
  );
}

/* ---------------- daily token budget ---------------- */

export function BudgetGauge({ used, limit }: { used: number; limit: number }) {
  const fraction = Math.min(1, used / limit);
  const state = fraction >= 1 ? "error" : fraction >= 0.8 ? "attention" : "normal";
  const word = state === "error" ? "Paused until midnight" : state === "attention" ? "Near today's limit" : "Within today's budget";
  return (
    <div className="flex min-w-0 flex-col gap-2" role="img" aria-label={`${fmt(used)} of ${fmt(limit)} tokens used today. ${word}.`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1" aria-hidden>
        <span className="dna-figure text-dna-xs text-dna-ivory">
          {fmt(used)} <span className="text-dna-titanium">/ {fmt(limit)}</span>
        </span>
        <span
          className={cn(
            "text-dna-xs",
            state === "error" ? "font-medium text-dna-oxide" : state === "attention" ? "font-medium text-dna-amber" : "text-dna-titanium",
          )}
        >
          {word}
        </span>
      </div>
      <span className="relative block h-1.5 overflow-hidden rounded-full ring-1 ring-dna-line-strong ring-inset" aria-hidden>
        <span
          className={cn("absolute inset-y-0 left-0", state === "error" ? "bg-dna-oxide" : state === "attention" ? "bg-dna-amber" : "bg-dna-ivory")}
          style={{ width: `${fraction * 100}%` }}
        />
        {[0.25, 0.5, 0.75].map((f) => (
          <span key={f} className="absolute inset-y-0 w-px bg-dna-base" style={{ left: `${f * 100}%` }} />
        ))}
      </span>
    </div>
  );
}
