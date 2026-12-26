// Linking this engine to a City account: only the owner's explicit yes sends anything, only the code, the name and
// the token are ever sent, the token is never shown, and cancelling from either side ends it. The City is a fake.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { cleanLinkCode, LINK_CODE_ALPHABET, showLinkCode } from "@/lib/domain/city-link";
import { getDb } from "@/server/db/connection";
import { checkCityLink, cityAddress, getCityLink, linkToCity, unlinkFromCity } from "@/server/services/city-link";
import { engineContext, type WorkspaceContext } from "@/server/workspace-context";

const owner: WorkspaceContext = { workspaceId: "personal", actor: { type: "user", id: "local-user" } };
const TOKEN = "t".repeat(43);
const GOOD = { code: "k7q4-m2xd", name: "  Home   computer " };
const realFetch = globalThis.fetch;
let dir = "";
let sent: { url: string; headers: Record<string, string>; body: string; redirect?: string }[] = [];
let answers: (Response | Error)[] = [];
const says = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), "ee-city-link-"));
  process.env.EVOLUTION_ENGINE_DB_PATH = path.join(dir, "test.sqlite");
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, headers: init.headers as Record<string, string>, body: String(init.body), redirect: init.redirect });
    const answer = answers.shift() ?? new Error("no answer");
    if (answer instanceof Error) throw answer;
    return answer;
  }) as typeof fetch;
});
after(() => {
  globalThis.fetch = realFetch;
  getDb().close();
  delete process.env.EVOLUTION_ENGINE_DB_PATH;
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  sent = [];
  answers = [];
  delete process.env.EVO_CITY_URL;
  getDb().exec("DELETE FROM city_link; DELETE FROM authorization_log");
});
const link = async () => {
  answers = [says(200, { token: TOKEN, handle: "maya" })];
  assert.deepEqual(await linkToCity(owner, GOOD, true), { ok: true, message: "Linked to @maya." });
  sent = [];
};

describe("the code", () => {
  it("is easy to type: any case, with or without the dash, and nothing that looks like something else", () => {
    for (const typed of ["K7Q4M2XD", "k7q4-m2xd", " K7Q4 M2XD "]) assert.equal(cleanLinkCode(typed), "K7Q4M2XD");
    for (const wrong of ["", "K7Q4M2X", "K7Q4M2XD2", "K7Q4M2X0", "K7Q4M2XÉ", null, 7, "K".repeat(99)]) assert.equal(cleanLinkCode(wrong), null, String(wrong));
    assert.ok(![..."01ILOU"].some((c) => LINK_CODE_ALPHABET.includes(c)));
    assert.equal(cleanLinkCode(showLinkCode("K7Q4M2XD")), "K7Q4M2XD");
  });
});

describe("linking", () => {
  it("sends the code and the name, and nothing else", async () => {
    answers = [says(200, { token: TOKEN, handle: "maya" })];
    assert.equal((await linkToCity(owner, GOOD, true)).ok, true);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].url, "http://localhost:3200/api/engine/link");
    assert.deepEqual(JSON.parse(sent[0].body), { code: "K7Q4M2XD", name: "Home computer" });
    assert.deepEqual(Object.keys(sent[0].headers), ["content-type"]);
    assert.equal(sent[0].redirect, "error");
    const shown = await getCityLink(owner);
    assert.deepEqual([shown?.handle, shown?.engineName], ["maya", "Home computer"]);
    assert.ok(!JSON.stringify(shown).includes(TOKEN), "the token is never shown");
    const log = getDb().prepare("SELECT action, tier, decision FROM authorization_log").all();
    assert.deepEqual(log.map((r) => ({ ...r })), [{ action: "city.link", tier: "protected", decision: "allowed" }]);
  });
  it("sends nothing without the owner's own yes", async () => {
    assert.equal((await linkToCity(owner, GOOD, false)).ok, false);
    assert.equal((await linkToCity(engineContext("personal"), GOOD, true)).ok, false);
    assert.equal((await linkToCity({ workspaceId: "personal", actor: { type: "agent", id: "a" } }, GOOD, true)).ok, false);
    for (const bad of [{ code: "nope", name: "x" }, { code: GOOD.code, name: "  " }, { code: GOOD.code, name: "x".repeat(41) }]) assert.equal((await linkToCity(owner, bad, true)).ok, false);
    assert.equal(sent.length, 0);
  });
  it("keeps nothing after a wrong code, a strange answer or no answer", async () => {
    const odd: (Response | Error)[] = [says(403, {}), says(429, {}), says(500, {}), says(200, { token: "short", handle: "maya" }), says(200, { token: TOKEN, handle: "<b>" }), new Response("<html>"), new Error("down")];
    for (const answer of odd) {
      answers = [answer];
      assert.equal((await linkToCity(owner, GOOD, true)).ok, false);
      assert.equal(await getCityLink(owner), null);
    }
  });
  it("is one link at a time; a second token from another window is handed back", async () => {
    await link();
    assert.equal((await linkToCity(owner, GOOD, true)).ok, false);
    assert.equal(sent.length, 0);
    await unlinkFromCity(owner);
    sent = [];
    answers = [says(200, { token: TOKEN, handle: "maya" }), says(200, { token: "u".repeat(43), handle: "maya" }), says(200, {})];
    const both = await Promise.all([linkToCity(owner, GOOD, true), linkToCity(owner, GOOD, true)]);
    assert.equal(both.filter((r) => r.ok).length, 1);
    assert.equal(sent.at(-1)?.url, "http://localhost:3200/api/engine/unlink");
    assert.notEqual(sent.at(-1)?.headers.authorization, `Bearer ${getDb().prepare("SELECT token FROM city_link").get()?.token}`);
  });
  it("only ever talks to https, or to this computer", () => {
    for (const [url, expected] of [["https://evo.example/x?y", "https://evo.example"], ["http://localhost:3200", "http://localhost:3200"], ["http://evo.example", null], ["ftp://evo.example", null], ["nonsense", null], ["http://localhost.evil.example", null]] as const) {
      process.env.EVO_CITY_URL = url;
      assert.equal(cityAddress(), expected, url);
    }
  });
});

describe("ending it", () => {
  it("from the City: the next check forgets it here", async () => {
    await link();
    answers = [says(200, { handle: "maya" })];
    assert.match((await checkCityLink(owner)).message, /Still linked/);
    assert.deepEqual([sent[0].headers.authorization, sent[0].body], [`Bearer ${TOKEN}`, "{}"]);
    answers = [says(401, {})];
    await checkCityLink(owner);
    assert.equal(await getCityLink(owner), null);
  });
  it("is not ended by the City being away", async () => {
    await link();
    for (const answer of [new Error("down"), says(500, {}), says(429, {})]) {
      answers = [answer];
      assert.equal((await checkCityLink(owner)).ok, false);
      assert.ok(await getCityLink(owner));
    }
  });
  it("from here: always works, and says so if the City didn't hear", async () => {
    await link();
    answers = [new Error("down")];
    assert.match((await unlinkFromCity(owner)).message, /Also choose Unlink in your City account/);
    assert.equal(await getCityLink(owner), null);
    await link();
    answers = [says(200, {})];
    assert.match((await unlinkFromCity(owner)).message, /both sides/);
  });
  it("only the owner checks or unlinks", async () => {
    await link();
    for (const work of [checkCityLink, unlinkFromCity]) assert.equal((await work(engineContext("personal"))).ok, false);
    assert.ok(await getCityLink(owner));
    assert.equal(sent.length, 0);
  });
});
