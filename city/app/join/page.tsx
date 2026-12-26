import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Frame } from "@city/components/frame";
import { OpenInvitation, TwoQuestions } from "@city/components/joining";
import { EmailAndCode } from "@city/components/sign-in";
import { pool } from "@city/server/db";
import { ticketStep } from "@city/server/joining";
import { readTicket, viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Join" };

/** Invitation, two questions, email: the ticket says which step this browser is at. */
export default async function JoinPage() {
  if (await viewer()) redirect("/");
  const step = await ticketStep(pool(), await readTicket());
  return (
    <Frame viewer={null} narrow>
      {step === null ? <OpenInvitation /> : step === "questions" ? <TwoQuestions /> : <EmailAndCode joining />}
    </Frame>
  );
}
