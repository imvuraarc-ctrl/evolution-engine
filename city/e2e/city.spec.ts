// The City in a real browser: joining on a phone, a Room, two people, blocking, reporting, passkeys, leaving.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";

const city = process.cwd(); // set by e2e/run.mjs
const shots = path.join(city, ".e2e-artifacts", "screenshots");
mkdirSync(shots, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });

// Each test starts with fresh limits: every visitor here has the same address.
test.beforeEach(async () => {
  const db = new Client({ connectionString: process.env.CITY_DATABASE_URL });
  await db.connect();
  await db.query("DELETE FROM rate_limit");
  await db.end();
});

const invitation = () => execFileSync(process.execPath, ["--import", "./tests/support/register.mjs", "scripts/invite.mts", "Tester"], { cwd: city, encoding: "utf8" }).split("\n")[0];

async function email(to: string, after = 0): Promise<{ code: string; link: string }> {
  const folder = process.env.CITY_EMAIL_FOLDER!;
  let found: { to: string; text: string }[] = [];
  await expect.poll(() => {
    found = readdirSync(folder).sort().map((f) => JSON.parse(readFileSync(path.join(folder, f), "utf8"))).filter((e) => e.to === to);
    return found.length;
  }).toBeGreaterThan(after);
  const { text } = found.at(-1)!;
  return { code: /code is (\d{6})/.exec(text)![1], link: /http\S+/.exec(text)![0] };
}

/** Fails the test on any browser error, a blocked script included. */
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("404")) problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
}

async function questions(page: Page, year = "1990", state = "Maryland") {
  await page.getByLabel("Month").fill("4");
  await page.getByLabel("Day").fill("12");
  await page.getByLabel("Year").fill(year);
  await page.getByLabel("Where do you live?").selectOption(state);
  await page.getByRole("button", { name: "Continue" }).click();
}

async function join(page: Page, name: string) {
  await page.goto(invitation());
  await questions(page);
  await page.getByLabel("Email address").fill(`${name}@example.com`);
  await page.getByRole("button", { name: "Send me a code" }).click();
  await page.getByLabel("6-digit code").fill((await email(`${name}@example.com`)).code);
  await page.getByRole("button", { name: "Confirm" }).click();
  await page.getByLabel("Handle").fill(name);
  await expect(page.getByText(`@${name} is free.`)).toBeVisible();
  await page.getByLabel("Room name").fill(`${name}’s Room`);
  await page.getByRole("button", { name: "Open my Room" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${name}’s Room` })).toBeVisible();
}

const visitor = async (browser: Browser, name: string) => {
  const page = await (await browser.newContext()).newPage();
  await join(page, name);
  return page;
};

test("a new person joins on a phone and publishes", async ({ browser }) => {
  const page = await (await browser.newContext({ ...devices["Pixel 7"] })).newPage();
  const problems = watch(page);
  await page.goto("/");
  await shot(page, "1-arrive-phone");
  const link = invitation();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Two questions first" })).toBeVisible();
  expect(page.url()).not.toContain("#");
  await shot(page, "2-questions-phone");
  await questions(page);
  await page.getByLabel("Email address").fill("Phone@Example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await shot(page, "3-code-phone");
  const { code } = await email("phone@example.com");
  await page.getByLabel("6-digit code").fill(code === "123123" ? "321321" : "123123");
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("That code didn't work.")).toBeVisible();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Confirm" }).click();
  await page.getByLabel("Handle").fill("admin");
  await expect(page.getByText("That name is reserved.")).toBeVisible();
  await page.getByLabel("Handle").fill("paper_phone");
  await page.getByLabel("Room name").fill("The Paper Room");
  await expect(page.getByText("@paper_phone is free.")).toBeVisible();
  await shot(page, "4-name-phone");
  await page.getByRole("button", { name: "Open my Room" }).click();
  await page.getByLabel("Write a post").fill("Bound six notebooks today.\n<b>Waxed</b> the thread first.");
  await page.getByRole("button", { name: "Publish to my Room" }).click();
  await expect(page.getByText("<b>Waxed</b> the thread first.")).toBeVisible();
  await expect(page.getByLabel("Write a post")).toHaveValue("");
  await shot(page, "5-room-phone");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(problems).toEqual([]);

  // The same invitation again, from somewhere else.
  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(other.getByText("This invitation has been used")).toBeVisible();
});

test("under 18 is refused plainly, and going back doesn't help", async ({ page }) => {
  const link = invitation();
  await page.goto(link);
  await questions(page, String(new Date().getFullYear() - 12));
  await expect(page.getByRole("heading", { name: "We can’t open an account" })).toBeVisible();
  await page.goto(link);
  await expect(page.getByText("This invitation has been used, cancelled or has run out.")).toBeVisible();
});

test("a stranger can't sign in, and isn't told why", async ({ page }) => {
  await page.goto("/signin");
  await page.getByLabel("Email address").fill("stranger@example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  for (const place of ["/rooms", "/rooms/paper_phone", "/sharing", "/moderation"]) {
    await page.goto(place);
    await expect(page).toHaveURL(/\/signin$/);
  }
  expect((await page.request.get("/sharing/download")).status()).toBe(401);
  for (const route of ["sign-up/email", "sign-in/email-otp", "email-otp/send-verification-otp", "update-user", "delete-user", "get-session"]) {
    expect((await page.request.post(`/api/auth/${route}`, { data: {} })).status(), route).toBe(404);
  }
});

test("the emailed link signs in only after a press, even on another device", async ({ browser }) => {
  const page = await visitor(browser, "linker");
  await page.goto("/sharing");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("main").getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email address").fill("linker@example.com");
  await page.getByRole("button", { name: "Send me a code" }).click();
  const { link } = await email("linker@example.com", 1);
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link);
  await expect(phone.getByRole("heading", { name: "Is this you?" })).toBeVisible();
  expect(phone.url()).not.toContain("code");
  await phone.goto(link); // opened twice, as a scanner would
  await phone.reload();
  await phone.goto("about:blank");
  await phone.goto(link);
  await phone.getByRole("button", { name: "Confirm" }).click();
  await expect(phone.getByRole("heading", { level: 1, name: "linker’s Room" })).toBeVisible();
});

test("notes, hiding, blocking, reporting and the owner's review", async ({ browser }) => {
  const maya = await visitor(browser, "maya");
  const jon = await visitor(browser, "jon");
  const owner = await visitor(browser, "owner");
  const problems = [maya, jon, owner].map(watch);
  await maya.getByText("Edit Room").click();
  await maya.getByLabel("Your story").fill("I bind books by hand and write down what works.");
  await maya.getByRole("button", { name: "Save" }).click();
  await expect(maya.getByText("Saved.")).toBeVisible();
  await maya.getByLabel("Write a post").fill("Waxing the thread first stopped it tangling.");
  await maya.getByRole("button", { name: "Publish to my Room" }).click();

  await jon.goto("/rooms");
  await shot(jon, "6-rooms");
  await jon.getByRole("link", { name: /maya’s Room/ }).click();
  await jon.getByLabel("Leave a note").fill("Which thread do you use?");
  await jon.getByRole("button", { name: "Leave it" }).click();
  await expect(jon.getByText("Your note is on the door.")).toBeVisible();
  await jon.getByLabel("Leave a note").fill("Buy my thread!!");
  await jon.getByRole("button", { name: "Leave it" }).click();
  await expect(jon.getByText("Buy my thread!!")).toBeVisible();
  await expect(jon.getByLabel("Write a post")).toHaveCount(0);
  await shot(jon, "7-visiting");

  await maya.reload();
  await shot(maya, "8-my-room");
  await maya.getByRole("button", { name: "Hide: Which thread do you use?" }).click();
  await expect(maya.getByText("Which thread do you use?")).toHaveCount(0);
  await maya.getByRole("button", { name: "Report: Buy my thread!!" }).click();
  await maya.getByLabel("What is wrong?").selectOption("spam");
  await maya.getByRole("button", { name: "Send report" }).click();
  await expect(maya.getByText("Buy my thread!!")).toHaveCount(0);

  await maya.goto("/moderation");
  await expect(maya.getByRole("heading", { name: "That isn’t here" })).toBeVisible();

  await maya.goto("/rooms/jon");
  await maya.getByRole("button", { name: "Block: @jon" }).click();
  await expect(maya.getByRole("button", { name: "Cancel" })).toBeFocused();
  await maya.getByRole("button", { name: "Block: @jon" }).click();
  await expect(maya).toHaveURL(/\/rooms$/);
  await expect(maya.getByRole("link", { name: /jon’s Room/ })).toHaveCount(0);
  await jon.goto("/rooms/maya");
  await expect(jon.getByRole("heading", { name: "That isn’t here" })).toBeVisible();

  await owner.getByRole("link", { name: "Review" }).first().click();
  await expect(owner.getByText("Buy my thread!!")).toBeVisible();
  await owner.getByLabel("What to do").selectOption("suspend");
  await owner.getByLabel("Reason").fill("Spam");
  await shot(owner, "9-review");
  await owner.getByRole("button", { name: "Decide" }).click();
  await expect(owner.getByText("No reports are waiting.")).toBeVisible();
  await jon.goto("/rooms");
  await expect(jon).toHaveURL(/\/signin$/);

  await owner.getByLabel("Who is it for?").fill("Sam");
  await owner.getByRole("button", { name: "Make an invitation" }).click();
  await expect(owner.getByLabel("Invitation link")).toHaveValue(/\/join#.{40,}/);
  expect(problems.flat()).toEqual([]);
});

test("a passkey replaces the email", async ({ browser }) => {
  const page = await visitor(browser, "keyholder");
  const problems = watch(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.goto("/sharing");
  await page.getByRole("button", { name: "Add a passkey" }).click();
  await expect(page.getByText("Passkey added.")).toBeVisible();
  await expect(page.getByText(/Passkey 1, added/)).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/signin");
  await shot(page, "10-sign-in");
  await page.getByRole("button", { name: "Use a passkey" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "keyholder’s Room" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("an engine links with a code, can do nothing else, and is cut off at once", async ({ browser }) => {
  const page = await visitor(browser, "engineer");
  await page.goto("/sharing");
  await page.getByRole("button", { name: "Get a code" }).click();
  const code = (await page.locator("output").textContent())!;
  expect(code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  // The engine is not a browser: no cookies.
  const engine = await (await browser.newContext()).newPage();
  const ask = (path: string, token?: string, data: object = {}) => engine.request.post(`/api/engine/${path}`, { data, headers: token ? { authorization: `Bearer ${token}` } : {} });
  expect((await ask("link", undefined, { code: "2222-2222", name: "x" })).status()).toBe(403);
  const linked = await ask("link", undefined, { code, name: "Home computer" });
  expect(linked.status()).toBe(200);
  expect(linked.headers()["cache-control"]).toBe("no-store");
  const { token, handle } = await linked.json();
  expect(handle).toBe("engineer");
  expect((await ask("link", undefined, { code, name: "again" })).status()).toBe(403);
  expect((await ask("status", token)).status()).toBe(200);
  expect((await ask("status")).status()).toBe(401);
  // The token opens nothing a person sees.
  expect((await engine.request.get("/sharing/download", { headers: { authorization: `Bearer ${token}` } })).status()).toBe(401);
  await page.reload();
  await expect(page.getByText("Home computer")).toBeVisible();
  await shot(page, "12-linked-engine");
  await page.getByRole("button", { name: "Unlink: Home computer" }).click();
  await page.getByRole("button", { name: "Unlink: Home computer" }).click();
  await expect(page.getByText("Home computer")).toHaveCount(0);
  expect((await ask("status", token)).status()).toBe(401);
});

test("taking back, downloading and leaving", async ({ browser }) => {
  const page = await visitor(browser, "leaver");
  await page.getByLabel("Write a post").fill("Here for a while.");
  await page.getByRole("button", { name: "Publish to my Room" }).click();
  // Typed while the first is still on its way: these words must not be lost.
  await page.getByLabel("Write a post").fill("Second post.");
  await expect(page.getByText("Here for a while.", { exact: true }).last()).toBeVisible();
  await expect(page.getByLabel("Write a post")).toHaveValue("Second post.");
  await page.getByRole("button", { name: "Publish to my Room" }).click();
  await expect(page.getByText("Second post.")).toBeVisible();
  await page.goto("/sharing");
  await shot(page, "11-sharing");
  await page.getByRole("button", { name: "Stop sharing: Second post." }).click();
  await page.getByRole("button", { name: "Stop sharing: Second post." }).click();
  await expect(page.getByText("Second post.")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  const copy = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  expect(copy.account.email).toBe("leaver@example.com");
  expect(copy.posts.map((p: { body: string }) => p.body)).toEqual(["Here for a while."]);
  await page.getByText("Delete my account").click();
  await page.getByLabel("Type leaver to confirm").fill("wrong");
  await page.getByRole("button", { name: "Delete it all" }).click();
  await expect(page.getByText("Type leaver to confirm.")).toBeVisible();
  await page.getByLabel("Type leaver to confirm").fill("leaver");
  await page.getByRole("button", { name: "Delete it all" }).click();
  await expect(page.getByRole("heading", { name: "Your account is gone" })).toBeVisible();
  await page.goto("/rooms");
  await expect(page).toHaveURL(/\/signin$/);
});

test("every page carries the protections", async ({ page }) => {
  const response = (await page.goto("/"))!;
  const headers = response.headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-robots-tag"]).toContain("noindex");
  expect(headers["x-powered-by"]).toBeUndefined();
  const again = (await page.goto("/"))!.headers()["content-security-policy"];
  expect(again).not.toBe(headers["content-security-policy"]);
});
