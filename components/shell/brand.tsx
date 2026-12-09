import Link from "next/link";

/** Logo mark + wordmark. Links home; not a heading (each page owns its `<h1>`). */
export function Brand() {
  return (
    <Link
      href="/"
      className="group flex items-center gap-3 rounded-xl"
      aria-label="Evolution Engine — go to Overview"
    >
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-strong text-xl font-bold text-white shadow-card transition-transform duration-200 ease-out-soft group-hover:scale-[1.04]"
      >
        E
      </span>
      <span aria-hidden="true" className="leading-tight">
        <span className="block text-lg font-bold tracking-tight text-ink">Evolution</span>
        <span className="block text-[0.7rem] font-medium tracking-[0.3em] text-ink-subtle">
          ENGINE
        </span>
      </span>
    </Link>
  );
}
