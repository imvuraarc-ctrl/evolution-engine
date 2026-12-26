// Invitations, the two questions, codes and sessions, on a real PostgreSQL.
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { auth, OPEN_AUTH_ROUTES } from "@city/server/auth";
import { readConfig } from "@city/server/config";
import { pool } from "@city/server/db";
import { codeEmail } from "@city/server/email";
import { answerQuestions, cancelInvitation, cleanEmail, createInvitation, listInvitations, openInvitation, releaseInvitations, setTicketEmail, ticketStep } from "@city/server/joining";
import { allow, LIMITS, networkAddress } from "@city/server/limits";
import { ADULT, emailCount, freshDatabase, joinAs, lastCode, readyToJoin, sendCode, enterCode } from "./support/people";

const count = async (sql: string) => Number((await pool().query(sql)).rows[0].count);
beforeEach(freshDatabase);
after(() => pool().end());

describe("invitations", () => {
  it("opens a browser's ticket without using the invitation up, and keeps no secret as is", async () => {
    const token = await createInvitation(pool(), "Maya");
    const ticket = await openInvitation(pool(), token);
    assert.ok(ticket);
    assert.equal(await ticketStep(pool(), ticket), "questions");
    assert.equal((await listInvitations(pool()))[0].state, "waiting");
    const stored = JSON.stringify([(await pool().query("SELECT * FROM invitation")).rows, (await pool().query("SELECT * FROM join_ticket")).rows]);
    assert.ok(!stored.includes(token) && !stored.includes(ticket));
  });
  it("refuses a made-up, cancelled or expired one, and stops tickets already given out", async () => {
    assert.equal(await openInvitation(pool(), "made-up"), null);
    const cancelled = await createInvitation(pool(), "A");
    const ticket = await openInvitation(pool(), cancelled);
    await cancelInvitation(pool(), (await listInvitations(pool()))[0].id);
    assert.equal(await openInvitation(pool(), cancelled), null);
    assert.equal(await ticketStep(pool(), ticket!), null);
    const old = await createInvitation(pool(), "B");
    await pool().query("UPDATE invitation SET expires_at = now() - interval '1 second'");
    assert.equal(await openInvitation(pool(), old), null);
  });
});

describe("the two questions", () => {
  const ask = async (answers: Partial<typeof ADULT>, now?: Date) => {
    const ticket = (await openInvitation(pool(), await createInvitation(pool(), "T")))!;
    return { ticket, result: await answerQuestions(pool(), ticket, { ...ADULT, ...answers }, now) };
  };
  it("keeps only that an adult passed, never the birth date or state", async () => {
    const { ticket, result } = await ask({ month: 3, day: 17, year: 1971, state: "Vermont" });
    assert.equal(result, "ok");
    assert.equal(await ticketStep(pool(), ticket), "email");
    const stored = JSON.stringify((await pool().query("SELECT * FROM join_ticket")).rows);
    assert.ok(!/1971|Vermont/.test(stored), stored);
  });
  it("refuses under 18 and outside the US, and ends the invitation, so nobody tries another birthday", async () => {
    for (const answers of [{ year: new Date().getFullYear() - 10 }, { state: "Outside the United States" }]) {
      const { ticket, result } = await ask(answers);
      assert.equal(result, "refused");
      assert.equal(await ticketStep(pool(), ticket), null);
      assert.equal((await listInvitations(pool()))[0].state, "cancelled");
    }
  });
  it("waits for the birthday everywhere in the US", async () => {
    const birthday = { month: 6, day: 15, year: 2008, state: "Hawaii" };
    assert.equal((await ask(birthday, new Date("2026-06-15T09:59:00Z"))).result, "refused");
    assert.equal((await ask(birthday, new Date("2026-06-15T10:00:00Z"))).result, "ok");
  });
  it("asks again for an impossible date or a made-up state", async () => {
    assert.equal((await ask({ month: 2, day: 30 })).result, "invalid");
    assert.equal((await ask({ state: "Atlantis" })).result, "invalid");
  });
  it("won't take an email before the questions are passed", async () => {
    const ticket = (await openInvitation(pool(), await createInvitation(pool(), "T")))!;
    assert.equal(await setTicketEmail(pool(), ticket, "skip@example.com"), false);
  });
});

describe("codes", () => {
  it("makes one account from one invitation, with the date the person confirmed being 18", async () => {
    await readyToJoin("maya@example.com");
    await sendCode("maya@example.com");
    const { user } = await enterCode("maya@example.com", lastCode("maya@example.com"));
    const { rows } = await pool().query('SELECT status, "adultConfirmedAt" FROM "user" WHERE id = $1', [user.id]);
    assert.equal(rows[0].status, "active");
    assert.ok(rows[0].adultConfirmedAt instanceof Date);
    assert.equal((await listInvitations(pool()))[0].state, "used");
    assert.equal(await count("SELECT count(*) FROM join_ticket"), 0);
  });
  it("sends nothing to an address with no account and no ticket", async () => {
    await sendCode("stranger@example.com");
    assert.equal(emailCount(), 0);
  });
  it("makes no account without a ticket, even with a valid code", async () => {
    await readyToJoin("maya@example.com");
    await sendCode("maya@example.com");
    await pool().query("DELETE FROM join_ticket");
    await assert.rejects(enterCode("maya@example.com", lastCode("maya@example.com")));
    assert.equal(await count('SELECT count(*) FROM "user"'), 0);
  });
  it("works once, and not twice at the same moment", async () => {
    await joinAs("maya");
    await sendCode("maya@example.com");
    const code = lastCode("maya@example.com");
    const tries = await Promise.allSettled([1, 2, 3, 4].map(() => enterCode("maya@example.com", code)));
    assert.equal(tries.filter((t) => t.status === "fulfilled").length, 1);
    await assert.rejects(enterCode("maya@example.com", code));
  });
  it("runs out after 10 minutes", async () => {
    await joinAs("maya");
    await sendCode("maya@example.com");
    const { rows } = await pool().query('SELECT "expiresAt" FROM verification');
    assert.ok(Math.abs(rows[0].expiresAt.getTime() - Date.now() - 600_000) < 10_000);
    await pool().query(`UPDATE verification SET "expiresAt" = now() - interval '1 second'`);
    await assert.rejects(enterCode("maya@example.com", lastCode("maya@example.com")));
  });
  it("stops working after three wrong guesses, and is not stored as is", async () => {
    await joinAs("maya");
    await sendCode("maya@example.com");
    const code = lastCode("maya@example.com");
    assert.ok(!JSON.stringify((await pool().query("SELECT value FROM verification")).rows).includes(code));
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 3; i++) await assert.rejects(enterCode("maya@example.com", wrong));
    await assert.rejects(enterCode("maya@example.com", code));
  });
  it("lets only one of two people with the same invitation in", async () => {
    const token = await createInvitation(pool(), "One");
    for (const email of ["a@example.com", "b@example.com"]) {
      const ticket = (await openInvitation(pool(), token))!;
      await answerQuestions(pool(), ticket, ADULT);
      await setTicketEmail(pool(), ticket, email);
      await sendCode(email);
    }
    const tries = await Promise.allSettled(["a@example.com", "b@example.com"].map((e) => enterCode(e, lastCode(e))));
    assert.equal(tries.filter((t) => t.status === "fulfilled").length, 1);
    assert.equal(await count('SELECT count(*) FROM "user"'), 1);
  });
  it("gives an invitation back only when a minute passed and no account came of it", async () => {
    const state = async () => (await listInvitations(pool()))[0].state;
    await readyToJoin("maya@example.com");
    await pool().query("UPDATE invitation SET used_at = now()");
    await releaseInvitations(pool());
    assert.equal(await state(), "used");
    await pool().query("UPDATE invitation SET used_at = now() - interval '2 minutes'");
    await releaseInvitations(pool());
    assert.equal(await state(), "waiting");
    await joinAs("jon");
    await pool().query("UPDATE invitation SET used_at = used_at - interval '2 minutes'");
    await releaseInvitations(pool());
    assert.equal(await state(), "used");
  });
  it("keeps no network address or browser name with a session, and lets a suspended account in nowhere", async () => {
    const id = await joinAs("maya");
    const { rows } = await pool().query('SELECT "ipAddress", "userAgent" FROM session');
    assert.deepEqual(rows[0], { ipAddress: null, userAgent: null });
    await sendCode("maya@example.com");
    const code = lastCode("maya@example.com");
    await pool().query(`UPDATE "user" SET status = 'suspended' WHERE id = $1`, [id]);
    await assert.rejects(enterCode("maya@example.com", code));
    const before = emailCount();
    await sendCode("maya@example.com");
    assert.equal(emailCount(), before);
  });
  it("can't be used to set protected account fields", async () => {
    await readyToJoin("maya@example.com");
    await sendCode("maya@example.com");
    const body = { email: "maya@example.com", otp: lastCode("maya@example.com"), status: "suspended", name: "Injected" };
    await auth().api.signInEmailOTP({ body: body as never }).catch(() => null);
    const { rows } = await pool().query('SELECT status, name FROM "user"');
    for (const row of rows) assert.deepEqual(row, { status: "active", name: "" });
  });
});

describe("the edges", () => {
  it("puts the emailed code after a #, where servers and logs never see it", () => {
    const { text } = codeEmail("a+b@example.com", "123456", new URL("https://evo.example"));
    const link = new URL(/https:\S+/.exec(text)![0]);
    assert.equal(link.search, "");
    assert.equal(link.pathname, "/confirm");
    assert.deepEqual(Object.fromEntries(new URLSearchParams(link.hash.slice(1))), { email: "a+b@example.com", code: "123456" });
  });
  it("opens only the four passkey routes of the sign-in library", () => {
    assert.equal(OPEN_AUTH_ROUTES.size, 4);
    for (const route of OPEN_AUTH_ROUTES) assert.match(route, /^(GET|POST) \/api\/auth\/passkey\//);
  });
  it("counts tries one by one, even at the same moment, and starts again later", async () => {
    const max = LIMITS.codePerEmail.max;
    const tries = await Promise.all(Array.from({ length: max + 4 }, () => allow(pool(), "codePerEmail", "a@example.com")));
    assert.equal(tries.filter(Boolean).length, max);
    assert.equal(await allow(pool(), "codePerEmail", "b@example.com"), true);
    assert.ok(!JSON.stringify((await pool().query("SELECT * FROM rate_limit")).rows).includes("example.com"));
    await pool().query("UPDATE rate_limit SET resets_at = now()");
    assert.equal(await allow(pool(), "codePerEmail", "a@example.com"), true);
  });
  it("trusts only the address our own proxy added", () => {
    assert.equal(networkAddress("6.6.6.6, 203.0.113.9", 1), "203.0.113.9");
    assert.equal(networkAddress("203.0.113.9", 1), "203.0.113.9");
    assert.equal(networkAddress(null, 1), "unknown");
    assert.equal(networkAddress("6.6.6.6", 0), "this-computer");
  });
  it("accepts ordinary email addresses only", () => {
    assert.equal(cleanEmail("  Maya@Example.COM "), "maya@example.com");
    for (const bad of ["", "maya", "a@b", "a b@example.com", "a@example.com\nbcc:x@example.com", "<a@example.com>", "a,b@example.com"]) assert.equal(cleanEmail(bad), null, bad);
  });
  it("won't start with unsafe settings", () => {
    const good = { CITY_DATABASE_URL: "postgres://x", CITY_PUBLIC_URL: "https://evo.example", CITY_SECRET: "x".repeat(32), RESEND_API_KEY: "k", CITY_EMAIL_FROM: "Evo <a@evo.example>" };
    assert.equal(readConfig(good).secure, true);
    for (const bad of [{ CITY_PUBLIC_URL: "http://evo.example" }, { CITY_SECRET: "short" }, { CITY_EMAIL_FOLDER: "/tmp/x" }, { CITY_DATABASE_URL: "" }, { RESEND_API_KEY: "" }, { CITY_PROXY_HOPS: "-1" }]) assert.throws(() => readConfig({ ...good, ...bad }), JSON.stringify(bad));
  });
});
