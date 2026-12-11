/** The Evolution Lab's icon: a ring with a centre point and four ticks (no "AI sparkle"). */
export function LabIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden className={className}>
      <circle cx={12} cy={12} r={7.5} />
      <circle cx={12} cy={12} r={1.5} fill="currentColor" stroke="none" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5" strokeLinecap="round" />
    </svg>
  );
}
