import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@city/components/frame";
import { Lead, PageTitle } from "@city/components/parts";
import { pool } from "@city/server/db";
import { listRooms } from "@city/server/rooms";
import { member, viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Rooms" };

export default async function RoomsPage() {
  const me = await member();
  const rooms = await listRooms(pool(), me.id);
  return (
    <Frame viewer={await viewer()}>
      <PageTitle>Rooms</PageTitle>
      <Lead>Everyone in the test, by Room name.</Lead>
      {rooms.length ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {rooms.map((room) => (
            <li key={room.handle}>
              <Link href={`/rooms/${room.handle}`} className="dna-surface-raised dna-tactile block h-full rounded-dna-card p-5">
                <span className="block font-dna-serif text-dna-lg font-medium break-words text-dna-ivory">{room.name}</span>
                <span className="mt-1 block text-dna-sm break-all text-dna-titanium">@{room.handle}</span>
                <span className="mt-3 line-clamp-2 block text-dna-sm break-words text-dna-ivory">{room.story || "No story yet."}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 text-dna-sm text-dna-titanium">No other Rooms yet. When the next person joins, their Room appears here.</p>
      )}
    </Frame>
  );
}
