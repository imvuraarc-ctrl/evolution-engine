import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Frame } from "@city/components/frame";
import { ChooseName } from "@city/components/joining";
import { viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Choose your name" };

export default async function WelcomePage() {
  const me = await viewer();
  if (!me) redirect("/signin");
  if (me.room) redirect("/");
  return (
    <Frame viewer={me}>
      <ChooseName />
    </Frame>
  );
}
