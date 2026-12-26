import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { block, deletePost, deleteNote, hideNote, leaveNote, publishPost, updateRoom } from "@city/app/room-actions";
import { ActionForm, ItemButton } from "@city/components/action-form";
import { Frame } from "@city/components/frame";
import { Field, PageTitle, SectionTitle, TextArea, When, Words } from "@city/components/parts";
import { ReportForm } from "@city/components/report-form";
import { pool } from "@city/server/db";
import { findRoom, listNotes, listPosts, ROOM_POSTS } from "@city/server/rooms";
import { REPORT_CATEGORIES } from "@city/server/safety";
import { member, viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "Room" };

const short = (text: string) => (text.length > 50 ? `${text.slice(0, 50)}…` : text);

export default async function RoomPage({ params }: { params: Promise<{ handle: string }> }) {
  const me = await member();
  const room = await findRoom(pool(), me.id, (await params).handle);
  if (!room) notFound();
  const [posts, notes] = await Promise.all([listPosts(pool(), room), listNotes(pool(), me.id, room)]);
  return (
    <Frame viewer={await viewer()}>
      <PageTitle>{room.name}</PageTitle>
      <p className="mt-1 text-dna-sm break-all text-dna-titanium">@{room.handle} · open to invited testers only</p>
      <div className="mt-4 max-w-2xl">{room.story ? <Words>{room.story}</Words> : <p className="text-dna-sm text-dna-titanium">{room.mine ? "No story yet. Say who you are and what you do." : "No story yet."}</p>}</div>
      {room.mine ? (
        <details className="mt-4 max-w-2xl">
          <summary className="w-fit cursor-pointer rounded-dna-control py-2 text-dna-sm text-dna-titanium underline decoration-dna-line-strong underline-offset-4">Edit Room</summary>
          <ActionForm action={updateRoom} submit="Save" pending="Saving…" look="secondary" keep className="mt-3">
            <Field id="room-name" name="name" label="Room name" defaultValue={room.name} maxLength={40} required />
            <TextArea id="room-story" name="story" label="Your story" defaultValue={room.story} maxLength={1000} />
          </ActionForm>
        </details>
      ) : (
        <div className="mt-3 -ml-2.5 flex flex-wrap items-center gap-1">
          <ReportForm kind="room" id={room.handle} about={room.name} categories={REPORT_CATEGORIES} />
          <ItemButton action={block} values={{ handle: room.handle }} label="Block" about={`@${room.handle}`} sure="Block them? You won’t see each other any more. They aren’t told." />
        </div>
      )}

      <div className="mt-8 grid gap-10 border-t border-dna-line-strong/40 pt-8 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="posts" className="min-w-0">
          <div id="posts"><SectionTitle>Posts</SectionTitle></div>
          {room.mine ? (
            <ActionForm action={publishPost} submit="Publish to my Room" pending="Publishing…" className="mt-4">
              <TextArea id="post" name="body" label="Write a post" maxLength={5000} required />
            </ActionForm>
          ) : null}
          {posts.length ? (
            <ul className="mt-6 flex flex-col gap-3">
              {posts.map((post) => (
                <li key={post.id} className="rounded-dna-control border-r-[1.5px] border-r-dna-gold bg-dna-raised p-4">
                  <Words>{post.body}</Words>
                  <p className="mt-2"><When date={post.createdAt} /></p>
                  <div className="mt-1 -ml-2.5">
                    {room.mine ? (
                      <ItemButton action={deletePost} values={{ id: post.id }} label="Delete" about={short(post.body)} sure="Delete this post? It can’t be brought back." />
                    ) : (
                      <ReportForm kind="post" id={post.id} about={short(post.body)} categories={REPORT_CATEGORIES} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-dna-sm text-dna-titanium">No posts yet.</p>
          )}
          {posts.length === ROOM_POSTS ? <p className="mt-4 text-dna-sm text-dna-titanium">These are the newest {ROOM_POSTS}.</p> : null}
        </section>

        <section aria-labelledby="notes" className="min-w-0">
          <div id="notes"><SectionTitle>Notes on the door</SectionTitle></div>
          {room.mine ? null : (
            <ActionForm action={leaveNote} submit="Leave it" pending="Leaving it…" look="primary" className="mt-4">
              <input type="hidden" name="handle" value={room.handle} />
              <TextArea id="note" name="body" label="Leave a note" maxLength={500} required />
            </ActionForm>
          )}
          {notes.length ? (
            <ul className="mt-6 flex flex-col gap-3">
              {notes.map((note) => (
                <li key={note.id} className="rounded-dna-control bg-dna-raised p-4">
                  <Words>{note.body}</Words>
                  <p className="mt-2 text-dna-xs break-all text-dna-titanium">@{note.handle} · <When date={note.createdAt} /></p>
                  <div className="mt-1 -ml-2.5 flex flex-wrap gap-1">
                    {room.mine ? <ItemButton action={hideNote} values={{ id: note.id }} label="Hide" about={short(note.body)} /> : null}
                    {note.mine ? (
                      <ItemButton action={deleteNote} values={{ id: note.id }} label="Take back" about={short(note.body)} />
                    ) : (
                      <ReportForm kind="note" id={note.id} about={short(note.body)} categories={REPORT_CATEGORIES} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-dna-sm text-dna-titanium">{room.mine ? "No notes yet. Visitors can leave one here." : "No notes yet."}</p>
          )}
        </section>
      </div>
    </Frame>
  );
}
