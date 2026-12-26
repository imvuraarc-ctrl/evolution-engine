import { handleProblem } from "@/lib/domain/joining";

export { checkAge, OUTSIDE_US, STATES } from "@/lib/domain/joining";

const TAKEN = ["maya", "jordan"]; // sample data

export function checkHandle(handle: string): { ok: boolean; message: string } {
  const problem = handleProblem(handle) ?? (TAKEN.includes(handle) ? "That name is taken. Try another." : null);
  return problem ? { ok: false, message: problem } : { ok: true, message: `@${handle} is free.` };
}
