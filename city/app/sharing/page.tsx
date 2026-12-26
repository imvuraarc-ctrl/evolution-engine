import type { Metadata } from "next";
import { clearStory, deleteAccount, deleteNote, deletePost, removePasskey, unblock, unlinkEngine } from "@city/app/room-actions";
import { signOut } from "@city/app/account-actions";
import { ActionForm, ItemButton } from "@city/components/action-form";
import { Frame } from "@city/components/frame";
import { Field, Lead, PageTitle, secondary, SectionTitle, When, Words } from "@city/components/parts";
import { AddPasskey } from "@city/components/passkeys";
import { LinkCode } from "@city/components/link-code";
import { pool } from "@city/server/db";
import { listEngines } from "@city/server/engines";
import { findRoom, listPosts } from "@city/server/rooms";
import { listBlocked } from "@city/server/safety";
import { listMyNotes, listPasskeys } from "@city/server/sharing";
import { member, viewer } from "@city/server/viewer";

export const metadata: Metadata = { title: "What you share" };

const row = "flex flex-col gap-1 py-4 md:flex-row md:items-start md:justify-between md:gap-6";
const short = (text: string) => (text.length > 50 ? `${text.slice(0, 50)}…` : text);

export default async function SharingPage() {
  const me = await member();
  const db = pool();
  const room = await findRoom(db, me.id, me.handle);
  if (!room) throw new Error("A member has no Room.");
  const [posts, notes, blocked, passkeys, engines] = await Promise.all([listPosts(db, room, null), listMyNotes(db, me.id), listBlocked(db, me.id), listPasskeys(db, me.id), listEngines(db, me.id)]);
  return (
    <Frame viewer={await viewer()}>
      <PageTitle>What you share</PageTitle>
      <Lead>Everything other people here can see from you. Take back any of it, any time.</Lead>
      <ul className="mt-6 divide-y divide-dna-line-strong/40 border-y border-dna-line-strong/40">
        <li className={row}>
          <div className="min-w-0"><p className="text-dna-sm break-words text-dna-ivory">@{room.handle}, “{room.name}”</p><p className="text-dna-xs text-dna-titanium">Handle and Room name. A Room needs both.</p></div>
        </li>
        {room.story ? (
          <li className={row}>
            <div className="min-w-0"><Words>{room.story}</Words><p className="text-dna-xs text-dna-titanium">Your story</p></div>
            <ItemButton action={clearStory} values={{}} label="Stop sharing" about="your story" sure="Clear your story?" />
          </li>
        ) : null}
        {posts.map((post) => (
          <li key={post.id} className={row}>
            <div className="min-w-0"><Words>{post.body}</Words><p className="text-dna-xs text-dna-titanium">Post · <When date={post.createdAt} /></p></div>
            <ItemButton action={deletePost} values={{ id: post.id }} label="Stop sharing" about={short(post.body)} sure="Delete this post?" />
          </li>
        ))}
        {notes.map((note) => (
          <li key={note.id} className={row}>
            <div className="min-w-0"><Words>{note.body}</Words><p className="text-dna-xs text-dna-titanium">Note on the door of {note.roomName} · <When date={note.createdAt} /></p></div>
            <ItemButton action={deleteNote} values={{ id: note.id }} label="Stop sharing" about={short(note.body)} sure="Delete this note?" />
          </li>
        ))}
      </ul>

      <section className="mt-10">
        <SectionTitle>People you blocked</SectionTitle>
        {blocked.length ? (
          <ul className="mt-2">{blocked.map(({ handle }) => <li key={handle} className="flex items-center justify-between gap-3 py-1"><span className="min-w-0 text-dna-sm break-all text-dna-ivory">@{handle}</span><ItemButton action={unblock} values={{ handle }} label="Unblock" about={`@${handle}`} /></li>)}</ul>
        ) : (
          <p className="mt-2 text-dna-sm text-dna-titanium">Nobody.</p>
        )}
      </section>

      <section className="mt-10">
        <SectionTitle>Signing in</SectionTitle>
        <p className="mt-2 text-dna-sm text-dna-titanium">Your email is <span className="break-all text-dna-ivory">{me.email}</span>. Nobody else here can see it. A passkey lets you use your fingerprint, face or device PIN instead of a code; those stay on your device.</p>
        <ul className="mt-2">{passkeys.map((key, i) => <li key={key.id} className="flex items-center justify-between gap-3 py-1"><span className="text-dna-sm text-dna-ivory">Passkey {i + 1}{key.createdAt ? <>, added <When date={key.createdAt} /></> : null}</span><ItemButton action={removePasskey} values={{ id: key.id }} label="Remove" about={`passkey ${i + 1}`} sure="Remove it?" /></li>)}</ul>
        <div className="mt-4 flex flex-wrap items-start gap-3">
          <AddPasskey />
          <form action={signOut}><button type="submit" className={secondary}>Sign out</button></form>
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>Your engine</SectionTitle>
        <p className="mt-2 text-dna-sm text-dna-titanium">Optional. If Evo Engine runs on your own computer, link it to this account: open its Settings, find “Your City account” and type a code from here. It asks for your yes there too. Your engine’s posts, thoughts and tasks stay on your computer, and it can’t publish anything here.</p>
        {engines.length ? (
          <ul className="mt-2">{engines.map((e) => <li key={e.id} className="flex items-center justify-between gap-3 py-1"><span className="min-w-0 text-dna-sm break-words text-dna-ivory">{e.name}<span className="block text-dna-xs text-dna-titanium">Linked <When date={e.linkedAt} />, last seen <When date={e.lastSeenAt} /></span></span><ItemButton action={unlinkEngine} values={{ id: e.id }} label="Unlink" about={e.name} sure="Unlink it now?" /></li>)}</ul>
        ) : null}
        <div className="mt-4"><LinkCode /></div>
      </section>

      <section className="mt-10 border-t border-dna-line-strong/40 pt-8">
        <SectionTitle>Your copy, and leaving</SectionTitle>
        <p className="mt-2 text-dna-sm text-dna-titanium">Download everything we hold about you as one file.</p>
        <a href="/sharing/download" download className={`${secondary} mt-3`}>Download everything</a>
        <details className="mt-6 max-w-xl">
          <summary className="w-fit cursor-pointer rounded-dna-control py-2 text-dna-sm text-dna-titanium underline decoration-dna-line-strong underline-offset-4">Delete my account</summary>
          <p className="mt-2 mb-4 text-dna-sm text-dna-ivory">This deletes your Room, posts, notes, passkeys and email address at once. It can’t be undone. Reports are kept for safety for up to 90 days after they’re decided, without your name.</p>
          <ActionForm action={deleteAccount} submit="Delete it all" pending="Deleting…" look="secondary" keep>
            <Field id="confirm-handle" name="handle" label={`Type ${me.handle} to confirm`} autoComplete="off" autoCapitalize="none" spellCheck={false} required />
          </ActionForm>
        </details>
      </section>
    </Frame>
  );
}
