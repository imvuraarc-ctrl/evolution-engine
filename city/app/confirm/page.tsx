import type { Metadata } from "next";
import { Frame } from "@city/components/frame";
import { ConfirmLink } from "@city/components/joining";
import { viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Confirm" };

export default async function ConfirmPage() {
  return (
    <Frame viewer={await viewer()} narrow>
      <ConfirmLink />
    </Frame>
  );
}
