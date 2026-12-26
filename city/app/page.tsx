import Link from "next/link";
import { redirect } from "next/navigation";
import { Frame } from "@city/components/frame";
import { Lead, primary } from "@city/components/parts";
import { viewer } from "@city/server/viewer";

export default async function Home() {
  const me = await viewer();
  if (me) redirect(me.room ? `/rooms/${me.room.handle}` : "/welcome");
  return (
    <Frame viewer={null}>
      <div className="py-4 md:py-12">
        <h1 className="max-w-xl font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">A place for your life and your work.</h1>
        <Lead>Write, keep a Room of your own, and decide what you share. No ads, no follower counts, and nothing to install.</Lead>
        <Link href="/signin" className={`${primary} mt-7`}>Sign in</Link>
        <p className="mt-6 text-dna-sm text-dna-titanium">New here? We’re testing with a few people, so you need an invitation. Open the link in it to begin.</p>
      </div>
    </Frame>
  );
}
