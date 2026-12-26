// npm run try (or `npm run city:try` from the main folder): the City on your own computer, with nothing to install.
// The database is PGlite, kept in city/.data/try. No email is sent: sign-in codes are printed in this window.
// Delete city/.data/try to start again. Never used online.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, watch, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import next from "next";
import { openPool } from "./pglite-pool.mjs";

const city = path.resolve(import.meta.dirname, "..");
const folder = path.join(city, ".data", "try");
const mail = path.join(folder, "mail");
const database = path.join(folder, "database");
const secretFile = path.join(folder, "secret");
const port = 3200;
process.chdir(city);

// The port is taken before the database is touched: two windows using one PGlite database would damage it.
let handle = (_, response) => response.writeHead(503, { "retry-after": "5" }).end("The trial City is starting. Try again in a moment.");
const server = createServer((request, response) => void handle(request, response));
await new Promise((resolve) => {
  server.once("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? `The trial City is already running, or something else is using port ${port}. Close the other window first.` : error.message);
    process.exit(1);
  });
  server.listen(port, "localhost", resolve);
});

mkdirSync(mail, { recursive: true });
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString("base64url"), { mode: 0o600 });

// Every setting is fixed here, so a real one can never leak into a trial.
Object.assign(process.env, {
  CITY_DATABASE_URL: "postgres://trial",
  CITY_PUBLIC_URL: `http://localhost:${port}`,
  CITY_SECRET: readFileSync(secretFile, "utf8"),
  CITY_OWNER_EMAILS: "me@example.com",
  CITY_PROXY_HOPS: "0",
  CITY_EMAIL_FOLDER: mail,
  RESEND_API_KEY: "",
  CITY_EMAIL_FROM: "",
});

console.log("Getting the trial City ready…");
// In its own process, which has closed the database before the app opens it.
const ready = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--import", "./tests/support/register.mjs", "scripts/try-prepare.mts", database], { cwd: city, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
if (ready.status !== 0) {
  console.error("The trial City could not start.");
  process.exit(1);
}

// The app finds this pool where it keeps its own, and never opens a connection to anything else.
globalThis.cityPool = await openPool(database);
const app = next({ dev: true, dir: city, hostname: "localhost", port });
await app.prepare();
server.on("upgrade", app.getUpgradeHandler());
handle = app.getRequestHandler();
console.log(`\n${ready.stdout.trimEnd()}\n\nCodes appear here instead of in an email. Press Ctrl+C to stop.\n`);

const shown = new Set();
watch(mail, (_, name) => {
  if (!name?.endsWith(".json") || shown.has(name)) return;
  try {
    const email = JSON.parse(readFileSync(path.join(mail, name), "utf8"));
    shown.add(name);
    console.log(`\n  Sign-in code for ${email.to}: ${/code is (\d{6})/.exec(email.text)?.[1]}\n`);
  } catch {
    // still being written: the next event has it whole
  }
});

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(signal, async () => {
    if (stopping) return;
    stopping = true;
    await globalThis.cityPool.end().catch(() => {});
    process.exit(0);
  });
