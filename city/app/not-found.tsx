import Link from "next/link";
import { Frame } from "@city/components/frame";
import { Lead, PageTitle, secondary } from "@city/components/parts";
import { viewer } from "@city/server/viewer";

export default async function NotFound() {
  return (
    <Frame viewer={await viewer()} narrow>
      <PageTitle>That isn’t here</PageTitle>
      <Lead>It may have been taken back, or the address may be wrong.</Lead>
      <Link href="/" className={`${secondary} mt-6`}>Go to my Room</Link>
    </Frame>
  );
}
