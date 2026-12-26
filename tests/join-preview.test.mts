// The sign-up rules shown in /design-preview/join (docs/social/phase-5-plan.md).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkAge, checkHandle, STATES } from "@/app/design-preview/join/_components/rules";

const today = new Date(2026, 11, 26); // 26 December 2026

describe("joining from a browser: the rules", () => {
  it("opens an account from the 18th birthday, not a day before", () => {
    assert.equal(checkAge(12, 26, 2008, today), "ok");
    assert.equal(checkAge(12, 27, 2008, today), "refused");
    assert.equal(checkAge(1, 1, 1980, today), "ok");
  });
  it("treats impossible and future dates as mistakes, not ages", () => {
    for (const [m, d, y] of [[2, 30, 1990], [13, 1, 1990], [0, 0, 0], [1, 1, 2030], [1, 1, 90]]) assert.equal(checkAge(m, d, y, today), "invalid");
  });
  it("offers the 50 states and the District of Columbia", () => {
    assert.equal(STATES.length, 51);
    assert.equal(new Set(STATES).size, 51);
  });
  it("refuses handles that are malformed, reserved or taken", () => {
    for (const bad of ["ab", "Has Space", "a".repeat(21), "imvura", "admin", "maya", "é_name"]) assert.equal(checkHandle(bad).ok, false, bad);
    assert.equal(checkHandle("slow_press").ok, true);
  });
});
