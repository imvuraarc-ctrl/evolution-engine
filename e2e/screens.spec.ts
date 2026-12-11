// Stage 2 sweep (production build): every screen at five widths, at each
// translucency level, idle and with the work glow, stays readable and never
// overflows sideways. Runs after app.spec.ts, on its workspace data.
// Screenshots: .e2e-artifacts/screens/<SCREENS_LABEL or "latest">/.
import { test } from "@playwright/test";
import { sweepScreens } from "./support/screens";

test("every screen stays readable at every level, idle and glowing, at five widths", async ({ page }) => {
  test.setTimeout(30 * 60_000);
  await sweepScreens(page, { label: process.env.SCREENS_LABEL || "latest" });
});
