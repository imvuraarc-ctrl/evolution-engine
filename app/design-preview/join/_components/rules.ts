/** The preview's sign-up rules (docs/social/phase-5-plan.md): 18 or older, in the US, and a valid free handle. */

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

const RESERVED = ["admin", "evo", "evoengine", "imvura", "moderator", "support"];
const TAKEN = ["maya", "jordan"]; // sample data

export function checkHandle(handle: string): { ok: boolean; message: string } {
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) return { ok: false, message: "Use 3 to 20 small letters, numbers or underscores." };
  if (RESERVED.includes(handle)) return { ok: false, message: "That name is reserved. Try another." };
  if (TAKEN.includes(handle)) return { ok: false, message: "That name is taken. Try another." };
  return { ok: true, message: `@${handle} is free.` };
}
