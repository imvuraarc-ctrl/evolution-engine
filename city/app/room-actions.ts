"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { config } from "@city/server/config";
import { pool, type Db } from "@city/server/db";
import { cancelInvitation, createInvitation, invitationLink } from "@city/server/joining";
import { allow, type LIMITS } from "@city/server/limits";
import { createLinkCode, unlinkEngine as unlinkEngineById } from "@city/server/engines";
import * as rooms from "@city/server/rooms";
import type { Member, Outcome } from "@city/server/rooms";
import * as safety from "@city/server/safety";
import * as sharing from "@city/server/sharing";
import { auth } from "@city/server/auth";
import { member } from "@city/server/viewer";
import { headers } from "next/headers";

/** What a signed-in person can do. Each action finds out who is asking, checks the limit, then does one thing. */

export type ActionState = Outcome | null;
const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
};
const no = (message: string): Outcome => ({ ok: false, message });

async function act(limit: keyof typeof LIMITS | null, work: (db: Db, me: Member) => Promise<Outcome>): Promise<Outcome> {
  const me = await member();
  if (limit && !(await allow(pool(), limit, me.id))) return no("That's a lot at once. Wait a while, then try again.");
  const result = await work(pool(), me);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

async function ownerOnly(limit: keyof typeof LIMITS | null, work: (db: Db, me: Member) => Promise<Outcome>): Promise<Outcome> {
  return act(limit, async (db, me) => (me.owner ? work(db, me) : no("Only the owner can do that.")));
}

export async function publishPost(_: ActionState, form: FormData) {
  return act("post", (db, me) => rooms.publishPost(db, me.id, field(form, "body")));
}
export async function deletePost(_: ActionState, form: FormData) {
  return act(null, (db, me) => rooms.deletePost(db, me.id, field(form, "id")));
}
export async function updateRoom(_: ActionState, form: FormData) {
  return act("roomChange", (db, me) => rooms.updateRoom(db, me.id, { name: field(form, "name"), story: field(form, "story") }));
}
export async function clearStory() {
  return act("roomChange", (db, me) => rooms.updateRoom(db, me.id, { name: me.roomName, story: "" }));
}
export async function leaveNote(_: ActionState, form: FormData) {
  return act("note", (db, me) => rooms.leaveNote(db, me.id, field(form, "handle"), field(form, "body")));
}
export async function hideNote(_: ActionState, form: FormData) {
  return act(null, (db, me) => rooms.hideNote(db, me.id, field(form, "id")));
}
export async function deleteNote(_: ActionState, form: FormData) {
  return act(null, (db, me) => rooms.deleteNote(db, me.id, field(form, "id")));
}
export async function report(_: ActionState, form: FormData) {
  return act("report", (db, me) => safety.report(db, me.id, { kind: field(form, "kind"), id: field(form, "id"), category: field(form, "category"), details: field(form, "details") }));
}
export async function block(_: ActionState, form: FormData) {
  const result = await act(null, (db, me) => safety.block(db, me.id, field(form, "handle")));
  if (result.ok) redirect("/rooms");
  return result;
}
export async function unblock(_: ActionState, form: FormData) {
  return act(null, (db, me) => safety.unblock(db, me.id, field(form, "handle")));
}
export async function removePasskey(_: ActionState, form: FormData) {
  return act(null, (db, me) => sharing.removePasskey(db, me.id, field(form, "id")));
}

export type LinkState = { ok: boolean; message: string; code?: string } | null;
export async function getLinkCode(): Promise<LinkState> {
  let code: string | undefined;
  const result = await act("linkCode", async (db, me) => {
    code = await createLinkCode(db, me.id);
    return { ok: true, message: "It works once, for 10 minutes." };
  });
  return { ...result, code };
}
export async function unlinkEngine(_: ActionState, form: FormData) {
  return act(null, (db, me) => unlinkEngineById(db, me.id, field(form, "id")));
}

export async function deleteAccount(_: ActionState, form: FormData): Promise<ActionState> {
  const me = await member();
  const result = await sharing.deleteAccount(me.id, field(form, "handle"));
  if (!result.ok) return result;
  try {
    await auth().api.signOut({ headers: await headers() }); // clears the cookie; the session is already gone
  } catch {
    // nothing left to sign out of
  }
  redirect("/goodbye");
}

export async function decide(_: ActionState, form: FormData) {
  return ownerOnly(null, (_db, me) => safety.decide(me.id, { reportId: field(form, "id"), action: field(form, "action"), reason: field(form, "reason") }));
}

export type InviteState = { ok: boolean; message: string; link?: string } | null;
export async function invite(_: InviteState, form: FormData): Promise<InviteState> {
  let link: string | undefined;
  const result = await ownerOnly("invite", async (db) => {
    link = invitationLink(await createInvitation(db, field(form, "label")), config().publicUrl);
    return { ok: true, message: "Copy this link now: it is shown only once." };
  });
  return { ...result, link };
}
export async function cancelInvite(_: ActionState, form: FormData) {
  return ownerOnly(null, async (db) => {
    const id = field(form, "id");
    if (!rooms.isId(id)) return no(rooms.GONE);
    await cancelInvitation(db, id);
    return { ok: true, message: "Cancelled." };
  });
}
