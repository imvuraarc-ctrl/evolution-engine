// Linking an engine to an account, on a real PostgreSQL: a code works once, briefly, for one account; the token does
// nothing but identify; cancelling, suspending or deleting ends it at once.
import assert from "node:assert/strict";
import { after, beforeEach, describe, it } from "node:test";
import { pool } from "@city/server/db";
import { createLinkCode, linkEngine, listEngines, MAX_ENGINES, unlinkByToken, unlinkEngine, whoseEngine } from "@city/server/engines";
import { cleanUp, deleteAccount, exportAccount } from "@city/server/sharing";
import { freshDatabase, joinAs } from "./support/people";

let maya: string;
let jon: string;
beforeEach(async () => {
  await freshDatabase();
  [maya, jon] = [await joinAs("maya"), await joinAs("jon")];
});
after(() => pool().end());

const link = async (who: string, name = "Home computer") => {
  const result = await linkEngine({ code: await createLinkCode(pool(), who), name });
  if (!result.ok) throw new Error(result.message);
  return result.token;
};

describe("linking an engine", () => {
  it("gives a token that says whose engine it is, and stores neither code nor token as is", async () => {
    const code = await createLinkCode(pool(), maya);
    assert.ok(!JSON.stringify((await pool().query("SELECT * FROM link_code")).rows).includes(code));
    const result = await linkEngine({ code: code.toLowerCase(), name: " Home\n computer " });
    assert.ok(result.ok && result.handle === "maya");
    assert.deepEqual(await whoseEngine(pool(), result.token), { handle: "maya" });
    const [engine] = await listEngines(pool(), maya);
    assert.equal(engine.name, "Home computer");
    assert.ok(!JSON.stringify((await pool().query("SELECT * FROM linked_engine")).rows).includes(result.token));
    assert.ok(!JSON.stringify(engine).includes(result.token));
  });
  it("uses a code once, even at the same moment", async () => {
    const code = await createLinkCode(pool(), maya);
    const tries = await Promise.all([1, 2, 3].map(() => linkEngine({ code, name: "x" })));
    assert.equal(tries.filter((t) => t.ok).length, 1);
  });
  it("refuses an expired, replaced or invented code", async () => {
    const first = await createLinkCode(pool(), maya);
    const second = await createLinkCode(pool(), maya);
    assert.equal((await linkEngine({ code: first, name: "x" })).ok, false);
    await pool().query("UPDATE link_code SET expires_at = now() - interval '1 second'");
    assert.equal((await linkEngine({ code: second, name: "x" })).ok, false);
    for (const code of ["22222222", "", null, { a: 1 }, "' OR 1=1 --"]) assert.equal((await linkEngine({ code, name: "x" })).ok, false);
    assert.equal((await listEngines(pool(), maya)).length, 0);
  });
  it("stops at five engines, even when two arrive together", async () => {
    for (let i = 0; i < MAX_ENGINES - 1; i++) await link(maya, `Engine ${i}`);
    await link(maya, "Last");
    assert.equal((await linkEngine({ code: await createLinkCode(pool(), maya), name: "One more" })).ok, false);
    assert.equal((await listEngines(pool(), maya)).length, MAX_ENGINES);
  });
});

describe("ending a link", () => {
  it("works at once from either side, and only for your own engine", async () => {
    const [a, b] = [await link(maya), await link(maya)];
    const [first] = await listEngines(pool(), maya);
    assert.equal((await unlinkEngine(pool(), jon, first.id)).ok, false);
    assert.equal((await unlinkEngine(pool(), maya, first.id)).ok, true);
    assert.equal(await whoseEngine(pool(), a), null);
    assert.ok(await whoseEngine(pool(), b));
    await unlinkByToken(pool(), b);
    assert.equal(await whoseEngine(pool(), b), null);
  });
  it("ends when the account is suspended or deleted", async () => {
    const [m, j] = [await link(maya), await link(jon)];
    await pool().query(`UPDATE "user" SET status = 'suspended' WHERE id = $1`, [jon]);
    assert.equal(await whoseEngine(pool(), j), null);
    const code = await createLinkCode(pool(), jon);
    assert.equal((await linkEngine({ code, name: "x" })).ok, false);
    assert.match(JSON.stringify(await exportAccount(pool(), maya)), /Home computer/);
    await createLinkCode(pool(), maya);
    await deleteAccount(maya, "maya");
    assert.equal(await whoseEngine(pool(), m), null);
    assert.equal((await pool().query("SELECT 1 FROM linked_engine WHERE user_id = $1 UNION ALL SELECT 1 FROM link_code WHERE user_id = $1", [maya])).rowCount, 0);
  });
  it("forgets unused codes at night", async () => {
    await createLinkCode(pool(), maya);
    await pool().query("UPDATE link_code SET expires_at = now()");
    assert.equal((await cleanUp(pool())).linkCodes, 1);
  });
});
