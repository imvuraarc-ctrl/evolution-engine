import type { ReactNode } from "react";

/** Objectives sits on a champagne white display (Console 2050 rollout Stage 2, group 3). */
export default function ObjectivesLayout({ children }: { children: ReactNode }) {
  return <div data-display="champagne">{children}</div>;
}
