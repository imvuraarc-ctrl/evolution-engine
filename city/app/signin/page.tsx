import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Frame } from "@city/components/frame";
import { EmailAndCode } from "@city/components/sign-in";
import { viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  if (await viewer()) redirect("/");
  return (
    <Frame viewer={null} narrow>
      <EmailAndCode joining={false} />
    </Frame>
  );
}
