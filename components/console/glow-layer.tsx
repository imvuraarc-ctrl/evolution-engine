import { cn } from "@/lib/cn";

/** The sapphire light itself (drawing only; whoever renders it decides when work is in progress). */
export function GlowLayer({ on, position = "fixed", className }: { on: boolean; position?: "fixed" | "absolute"; className?: string }) {
  return (
    <div aria-hidden="true" data-glow={on ? "on" : "off"} className={cn("dna-glow pointer-events-none inset-0 -z-10", position, className)}>
      <div className="dna-glow-light" />
    </div>
  );
}
