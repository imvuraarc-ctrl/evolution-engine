/** Who may join the City, and what a handle looks like (docs/social/phase-5-plan.md). Used by the City app and its preview. */

export const STATES =
  "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming".split(",");

export const OUTSIDE_US = "Outside the United States";
const MINIMUM_AGE = 18;

export type AgeAnswer = "ok" | "refused" | "invalid";

/** Whole years on `today`; an impossible date (30 February, a future year) is "invalid", not an age. */
export function checkAge(month: number, day: number, year: number, today: Date): AgeAnswer {
  const born = new Date(year, month - 1, day);
  const real = born.getFullYear() === year && born.getMonth() === month - 1 && born.getDate() === day;
  if (!real || year < 1900 || born > today) return "invalid";
  const hadBirthday = today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1) >= MINIMUM_AGE ? "ok" : "refused";
}

export const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;
const RESERVED = ["admin", "evo", "evoengine", "evo_engine", "imvura", "moderator", "root", "security", "staff", "support", "system"];

/** Why a handle can't be used, or null. Whether it is already taken is for the caller to check. */
export function handleProblem(handle: string): string | null {
  if (!HANDLE_PATTERN.test(handle)) return "Use 3 to 20 small letters, numbers or underscores.";
  if (RESERVED.includes(handle)) return "That name is reserved. Try another.";
  return null;
}
