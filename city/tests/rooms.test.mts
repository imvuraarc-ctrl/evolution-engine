// Rooms, posts, notes, blocking, reporting, and leaving, on a real PostgreSQL.
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { pool } from "@city/server/db";
import { migrate } from "@city/server/migrate";
import * as rooms from "@city/server/rooms";
import * as safety from "@city/server/safety";
import * as sharing from "@city/server/sharing";
import { freshDatabase, joinAs, sendCode } from "./support/people";

let maya: string;
let jo: string;
let sam: string;
beforeEach(async () => {
  await freshDatabase();
  [maya, jo, sam] = [await joinAs("maya"), await joinAs("jon"), await joinAs("sam")];
});
after(() => pool().end());

const room = async (viewer: string, handle: string) => rooms.findRoom(pool(), viewer, handle);
const posts = async (viewer: string, handle: string) => rooms.listPosts(pool(), (await room(viewer, handle))!);
const notes = async (viewer: string, handle: string) => rooms.listNotes(pool(), viewer, (await room(viewer, handle))!);
const reportIt = (who: string, kind: string, id: string, category = "spam") => safety.report(pool(), who, { kind, id, category, details: "" });

describe("a Room", () => {
  it("has one owner and one handle, even when two people ask at once", async () => {
    const { rows } = await pool().query(`INSERT INTO "user" (id, name, email, "emailVerified", "adultConfirmedAt") VALUES ('u1','','u1@example.com',true,now()), ('u2','','u2@example.com',true,now()) RETURNING id`);
    const both = await Promise.all(rows.map((r) => rooms.openRoom(pool(), r.id, { handle: "paper", name: "Paper" })));
    assert.equal(both.filter((r) => r.ok).length, 1);
    assert.equal((await rooms.openRoom(pool(), maya, { handle: "second", name: "Second" })).ok, false);
    for (const bad of ["ab", "admin", "Has Space", "a".repeat(21), "émile", "../x"]) assert.equal((await rooms.openRoom(pool(), "u2", { handle: bad, name: "x" })).ok, false, bad);
  });
  it("keeps words as words: markup untouched, invisible characters gone, limits held", async () => {
    await rooms.publishPost(pool(), maya, "<script>alert(1)</script>\r\nline\u202e two\u0000");
    assert.equal((await posts(jo, "maya"))[0].body, "<script>alert(1)</script>\nline two");
    for (const bad of ["", "   \n ", "\u200b", "x".repeat(5_001)]) assert.equal((await rooms.publishPost(pool(), maya, bad)).ok, false);
    assert.equal((await rooms.updateRoom(pool(), maya, { name: "Paper", story: "x".repeat(1_001) })).ok, false);
  });
  it("shows the newest 100 posts in the Room, and every one in What you share", async () => {
    await pool().query("INSERT INTO post (user_id, body) SELECT $1, 'post ' || n FROM generate_series(1, 105) n", [maya]);
    assert.equal((await posts(jo, "maya")).length, 100);
    assert.equal((await rooms.listPosts(pool(), (await room(maya, "maya"))!, null)).length, 105);
  });
  it("lets nobody change another person's things, whatever ids they send", async () => {
    await rooms.publishPost(pool(), maya, "Mine");
    await rooms.leaveNote(pool(), jo, "maya", "Hello");
    const post = (await posts(jo, "maya"))[0].id;
    const note = (await notes(maya, "maya"))[0].id;
    assert.equal((await rooms.deletePost(pool(), jo, post)).ok, false);
    assert.equal((await rooms.hideNote(pool(), sam, note)).ok, false);
    assert.equal((await rooms.hideNote(pool(), jo, note)).ok, false); // the writer takes it back instead
    assert.equal((await rooms.deleteNote(pool(), sam, note)).ok, false);
    for (const odd of ["", "1 OR 1=1", "'; DROP TABLE post; --"]) assert.equal((await rooms.deletePost(pool(), maya, odd)).ok, false);
    assert.equal((await posts(jo, "maya")).length, 1);
    assert.equal((await notes(jo, "maya")).length, 1);
    assert.equal((await rooms.deletePost(pool(), maya, post)).ok, true);
    assert.equal((await rooms.deleteNote(pool(), jo, note)).ok, true);
  });
  it("lets the owner hide a note, for everybody", async () => {
    await rooms.leaveNote(pool(), jo, "maya", "Hello");
    await rooms.hideNote(pool(), maya, (await notes(maya, "maya"))[0].id);
    for (const who of [maya, jo, sam]) assert.equal((await notes(who, "maya")).length, 0);
    assert.equal((await rooms.leaveNote(pool(), maya, "maya", "To myself")).ok, false);
  });
});

describe("blocking", () => {
  it("hides both people from each other everywhere, and only them", async () => {
    await rooms.publishPost(pool(), maya, "Mine");
    await rooms.leaveNote(pool(), jo, "maya", "From jo");
    await rooms.leaveNote(pool(), jo, "sam", "From jo to sam");
    await rooms.leaveNote(pool(), maya, "sam", "From maya to sam");
    const post = (await posts(jo, "maya"))[0].id;
    assert.equal((await safety.block(pool(), maya, "jon")).ok, true);
    for (const [a, b] of [[jo, "maya"], [maya, "jon"]]) {
      assert.equal(await room(a, b), null);
      assert.ok(!(await rooms.listRooms(pool(), a)).some((r) => r.handle === b));
      assert.equal((await rooms.leaveNote(pool(), a, b, "Hello?")).ok, false);
    }
    assert.equal((await reportIt(jo, "post", post)).ok, false);
    assert.equal((await notes(maya, "maya")).length, 0);
    assert.equal((await notes(sam, "maya")).length, 0); // gone from Maya's door for visitors too
    assert.deepEqual((await notes(maya, "sam")).map((n) => n.body), ["From maya to sam"]);
    assert.deepEqual((await notes(jo, "sam")).map((n) => n.body), ["From jo to sam"]);
    assert.equal((await notes(sam, "sam")).length, 2);
  });
  it("can be undone only by whoever did it, and nobody can block themselves", async () => {
    await safety.block(pool(), maya, "jon");
    await safety.unblock(pool(), jo, "maya");
    assert.equal(await room(jo, "maya"), null);
    assert.deepEqual(await safety.listBlocked(pool(), jo), []);
    await safety.unblock(pool(), maya, "jon");
    assert.ok(await room(jo, "maya"));
    assert.equal((await safety.block(pool(), maya, "maya")).ok, false);
  });
});

describe("reports", () => {
  it("keep the words, hide a reported note on the reporter's door, and put danger first", async () => {
    await rooms.leaveNote(pool(), jo, "maya", "Buy my things");
    await rooms.publishPost(pool(), jo, "I will find you");
    assert.equal((await reportIt(maya, "note", (await notes(maya, "maya"))[0].id)).ok, true);
    assert.equal((await notes(maya, "maya")).length, 0);
    const post = (await posts(maya, "jon"))[0].id;
    await reportIt(maya, "post", post, "threat");
    await reportIt(maya, "post", post, "threat"); // once is enough
    await rooms.deletePost(pool(), jo, post);
    const open = await safety.listReports(pool());
    assert.deepEqual(open.map((r) => [r.category, r.text]), [["threat", "I will find you"], ["spam", "Buy my things"]]);
  });
  it("refuse nonsense and reports about yourself", async () => {
    await rooms.publishPost(pool(), maya, "Mine");
    const post = (await posts(maya, "maya"))[0].id;
    assert.equal((await reportIt(maya, "post", post)).ok, false);
    for (const [kind, id, category] of [["constructor", "x", "spam"], ["post", "not-an-id", "spam"], ["post", post, "toString"]]) assert.equal((await reportIt(jo, kind, id, category)).ok, false);
  });
  it("are decided once, with a reason, and suspending signs the person out and hides them", async () => {
    await rooms.publishPost(pool(), jo, "Bad");
    await reportIt(maya, "post", (await posts(maya, "jon"))[0].id);
    const [{ id }] = await safety.listReports(pool());
    assert.equal((await safety.decide(sam, { reportId: id, action: "remove", reason: " " })).ok, false);
    const both = await Promise.all([1, 2].map(() => safety.decide(sam, { reportId: id, action: "suspend", reason: "Harm" })));
    assert.equal(both.filter((r) => r.ok).length, 1);
    assert.equal(await room(maya, "jon"), null);
    assert.equal(Number((await pool().query('SELECT count(*) FROM session WHERE "userId" = $1', [jo])).rows[0].count), 0);
    assert.equal((await pool().query("SELECT * FROM moderation_action")).rowCount, 1);
  });
  it("remove a post from the Room, and a Room's words", async () => {
    await rooms.publishPost(pool(), jo, "Bad");
    await rooms.updateRoom(pool(), jo, { name: "Bad name", story: "Bad story" });
    await reportIt(maya, "post", (await posts(maya, "jon"))[0].id);
    await reportIt(maya, "room", "jon");
    for (const r of await safety.listReports(pool())) await safety.decide(sam, { reportId: r.id, action: "remove", reason: "Rules" });
    assert.equal((await posts(maya, "jon")).length, 0);
    const now = await room(maya, "jon");
    assert.deepEqual([now?.name, now?.story], ["Room", ""]);
  });
});

/** Every text value in every table that mentions any of the words. */
async function traces(words: string[]): Promise<string[]> {
  const { rows: tables } = await pool().query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public'");
  const found: string[] = [];
  for (const { t } of tables) for (const row of (await pool().query(`SELECT * FROM "${t}"`)).rows) if (words.some((w) => JSON.stringify(row).includes(w))) found.push(`${t}: ${JSON.stringify(row)}`);
  return found;
}

describe("leaving", () => {
  it("gives a full copy, without other people's email addresses or who reported whom", async () => {
    await rooms.publishPost(pool(), maya, "My post");
    await rooms.leaveNote(pool(), jo, "maya", "From jo");
    await rooms.leaveNote(pool(), maya, "sam", "To sam");
    await reportIt(jo, "room", "maya");
    const copy = JSON.stringify(await sharing.exportAccount(pool(), maya));
    for (const mine of ["maya@example.com", "My post", "From jo", "To sam", "confirmed 18"]) assert.ok(copy.includes(mine), mine);
    for (const theirs of ["jon@example.com", "sam@example.com", jo, "spam"]) assert.ok(!copy.includes(theirs), theirs);
  });
  it("leaves nothing of the person in any table but the reported words, and rests the handle", async () => {
    await rooms.publishPost(pool(), maya, "My post");
    await rooms.publishPost(pool(), maya, "Reported words");
    await rooms.leaveNote(pool(), maya, "sam", "To sam");
    await safety.block(pool(), jo, "maya");
    await reportIt(sam, "post", (await posts(sam, "maya"))[0].id);
    await reportIt(sam, "room", "maya");
    await reportIt(maya, "room", "sam");
    await sendCode("maya@example.com");
    assert.equal((await sharing.deleteAccount(maya, "jon")).ok, false);
    assert.ok(await room(sam, "maya"));
    assert.equal((await sharing.deleteAccount(maya, "@Maya")).ok, true);
    assert.deepEqual(await traces([maya, "maya@example.com", "My post", "To sam"]), []);
    const { rows } = await pool().query("SELECT target_text, target_user_id, target_id FROM report WHERE target_kind = 'post'");
    assert.deepEqual(rows, [{ target_text: "Reported words", target_user_id: null, target_id: "deleted" }]);
    assert.equal(await rooms.handleTaken(pool(), "maya"), true);
    await pool().query("UPDATE resting_handle SET until = now()");
    assert.equal(await rooms.handleTaken(pool(), "maya"), false);
  });
  it("removes only your own passkeys", async () => {
    await pool().query(`INSERT INTO passkey (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp") VALUES ('k', 'p', $1, 'c', 0, 'singleDevice', false)`, [maya]);
    assert.equal((await sharing.removePasskey(pool(), jo, "k")).ok, false);
    assert.equal((await sharing.removePasskey(pool(), maya, "k")).ok, true);
  });
  it("clears out what has expired and nothing else", async () => {
    await reportIt(maya, "room", "jon");
    await reportIt(maya, "room", "sam");
    await pool().query(`UPDATE report SET state = 'dismissed', decided_at = now() - interval '91 days' WHERE target_user_id = $1`, [jo]);
    await pool().query(`UPDATE session SET "expiresAt" = now() - interval '1 day' WHERE "userId" = $1`, [jo]);
    const removed = await sharing.cleanUp(pool());
    assert.equal(removed.reports, 1);
    assert.equal(removed.sessions, 1);
    assert.equal((await pool().query("SELECT 1 FROM session")).rowCount, 2);
    assert.equal((await safety.listReports(pool())).length, 1);
  });
  it("migrates once", async () => assert.deepEqual(await migrate(), []));
});
