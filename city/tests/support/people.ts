// Shared steps for the City's tests: a fresh database, joining as a person, reading the last email.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { auth } from "@city/server/auth";
import { pool } from "@city/server/db";
import { migrate } from "@city/server/migrate";
import { answerQuestions, createInvitation, openInvitation, setTicketEmail } from "@city/server/joining";
import { openRoom } from "@city/server/rooms";

export async function freshDatabase() {
  await pool().query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
  await migrate();
  for (const file of emails()) rmSync(file);
}

const mail = process.env.CITY_EMAIL_FOLDER!;
const emails = () => readdirSync(mail).sort().map((f) => path.join(mail, f));
export const emailCount = () => emails().length;
export function lastCode(to: string): string {
  const found = emails().map((f) => JSON.parse(readFileSync(f, "utf8"))).filter((e) => e.to === to).at(-1);
  if (!found) throw new Error(`No email to ${to}.`);
  return /code is (\d{6})/.exec(found.text)![1];
}

export const ADULT = { month: 1, day: 1, year: 1990, state: "Maryland" };

/** An invitation opened, the questions passed and the email set: everything but the code. */
export async function readyToJoin(email: string): Promise<string> {
  const ticket = (await openInvitation(pool(), await createInvitation(pool(), "Test")))!;
  await answerQuestions(pool(), ticket, ADULT);
  await setTicketEmail(pool(), ticket, email);
  return ticket;
}

export const sendCode = (email: string) => auth().api.sendVerificationOTP({ body: { email, type: "sign-in" } });
export const enterCode = (email: string, otp: string) => auth().api.signInEmailOTP({ body: { email, otp } });

export async function joinAs(handle: string): Promise<string> {
  const email = `${handle}@example.com`;
  await readyToJoin(email);
  await sendCode(email);
  const { user } = await enterCode(email, lastCode(email));
  const opened = await openRoom(pool(), user.id, { handle, name: `${handle}'s Room` });
  if (!opened.ok) throw new Error(opened.message);
  return user.id;
}
