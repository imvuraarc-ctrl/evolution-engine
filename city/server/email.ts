import "server-only";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "./config";

export type Email = { to: string; subject: string; text: string };

/** The sign-in email. The link carries the code after a "#", which browsers never send to a server or a log. */
export function codeEmail(to: string, code: string, publicUrl: URL): Email {
  const link = new URL("/confirm", publicUrl);
  link.hash = new URLSearchParams({ email: to, code }).toString();
  return {
    to,
    subject: "Your Evo Engine sign-in code",
    text: `Your code is ${code}\n\nType it where you started, or open this link and press Confirm:\n${link}\n\nIt works once, for 10 minutes. If you didn't ask for it, ignore this email: nobody can sign in without it.\n\nEvo Engine, by Imvura`,
  };
}

/** Sends one email. Errors never repeat the address or the code. */
export async function sendEmail(email: Email): Promise<void> {
  const { email: how } = config();
  if (how.kind === "folder") {
    mkdirSync(how.path, { recursive: true });
    writeFileSync(path.join(how.path, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.json`), JSON.stringify(email));
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${how.key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: how.from, to: [email.to], subject: email.subject, text: email.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`The email service answered ${response.status}.`);
}
