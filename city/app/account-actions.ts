"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { auth, CODE_MINUTES } from "@city/server/auth";
import { pool } from "@city/server/db";
import { answerQuestions, cleanEmail, openInvitation, releaseInvitations, setTicketEmail } from "@city/server/joining";
import { allow } from "@city/server/limits";
import { handleTaken, openRoom, type Outcome } from "@city/server/rooms";
import { readTicket, viewer, visitorAddress, writeTicket } from "@city/server/viewer";
import { handleProblem } from "@/lib/domain/joining";

/** Joining and signing in. */

const no = (message: string): Outcome => ({ ok: false, message });
const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};

export async function enterInvitation(token: string): Promise<Outcome> {
  if (typeof token !== "string" || token.length > 100) return no("This invitation doesn't work.");
  if (!(await allow(pool(), "openInvitation", await visitorAddress()))) return no("Too many tries. Wait an hour, then open the link again.");
  const ticket = await openInvitation(pool(), token);
  if (!ticket) return no("This invitation has been used, cancelled or has run out. Ask for a new one.");
  await writeTicket(ticket);
  redirect("/join");
}

export type QuestionsState = { result: "invalid" | "expired" } | null;

export async function submitQuestions(_: QuestionsState, form: FormData): Promise<QuestionsState> {
  const ticket = await readTicket();
  if (!ticket) return { result: "expired" };
  const number = (name: string) => Number(field(form, name) || "0");
  const result = await answerQuestions(pool(), ticket, { month: number("month"), day: number("day"), year: number("year"), state: field(form, "state") });
  if (result === "refused") {
    await writeTicket(null);
    redirect("/join/refused");
  }
  if (result === "ok") redirect("/join");
  return { result };
}

export type CodeState = { step: "email" | "code"; email: string; message: string | null; ok: boolean };

/**
 * Sends a code. The answer is the same, and takes the same time, whether or not the address has an account:
 * the sending happens after the reply.
 */
export async function requestCode(_: CodeState, form: FormData): Promise<CodeState> {
  const typed = field(form, "email");
  const email = cleanEmail(typed);
  const again = (message: string): CodeState => ({ step: "email", email: typed.slice(0, 254), message, ok: false });
  if (!email) return again("Enter your full email address, like name@example.com.");
  const db = pool();
  if (!(await allow(db, "codePerAddress", await visitorAddress())) || !(await allow(db, "codePerEmail", email))) return again("Too many codes asked for. Wait an hour, then try again.");
  if (!(await allow(db, "emailsToday", "everyone"))) return again("We've sent all the emails we can today. Sign in with a passkey, or try tomorrow.");
  if (field(form, "joining") === "yes") {
    await releaseInvitations(db);
    const ticket = await readTicket();
    if (!ticket || !(await setTicketEmail(db, ticket, email))) return again("Your hour to finish joining is over. Open your invitation again.");
  }
  after(async () => {
    try {
      await auth().api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    } catch {
      console.error("A sign-in code could not be sent.");
    }
  });
  return { step: "code", email, message: null, ok: true };
}

export async function confirmCode(input: { email: string; code: string }): Promise<Outcome> {
  const email = cleanEmail(String(input.email));
  const code = String(input.code).replace(/\D/g, "");
  if (!email || code.length !== 6) return no("Enter the 6 numbers from the email.");
  const db = pool();
  if (!(await allow(db, "tryCodePerAddress", await visitorAddress())) || !(await allow(db, "tryCodePerEmail", email))) return no("Too many tries. Wait an hour, then ask for a new code.");
  try {
    await auth().api.signInEmailOTP({ body: { email, otp: code }, headers: await headers() });
  } catch {
    return no(`That code didn't work. Codes work once, for ${CODE_MINUTES} minutes. Check it, or ask for a new one.`);
  }
  await writeTicket(null);
  redirect("/");
}

export async function checkHandle(handle: string): Promise<Outcome> {
  if (!(await viewer())) return no("Sign in first.");
  const problem = handleProblem(String(handle));
  if (problem) return no(problem);
  return (await handleTaken(pool(), handle)) ? no("That name is taken. Try another.") : { ok: true, message: `@${handle} is free.` };
}

export async function chooseName(_: Outcome | null, form: FormData): Promise<Outcome | null> {
  const found = await viewer();
  if (!found) redirect("/signin");
  if (found.room) redirect("/");
  const result = await openRoom(pool(), found.id, { handle: field(form, "handle"), name: field(form, "name") });
  if (result.ok) redirect("/");
  return result;
}

export async function signOut(): Promise<void> {
  await auth().api.signOut({ headers: await headers() });
  redirect("/");
}
