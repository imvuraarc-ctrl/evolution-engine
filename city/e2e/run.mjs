// npm run test:e2e: builds the City, makes a fresh database, runs the browser tests, then drops the database.
// Needs CITY_TEST_SERVER, like the unit tests. `--no-build` skips the build; other arguments go to Playwright.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";

const server = process.env.CITY_TEST_SERVER;
if (!server) {
  console.error("Not run: set CITY_TEST_SERVER to a PostgreSQL address first (see city/README.md).");
  process.exit(1);
}
const city = path.resolve(import.meta.dirname, "..");
const name = `city_e2e_${process.pid}_${Date.now()}`;
const at = (database) => Object.assign(new URL(server), { pathname: `/${database}` }).href;
const mail = mkdtempSync(path.join(tmpdir(), "city-e2e-mail-"));
const env = {
  ...process.env,
  CITY_E2E: "1",
  CITY_DATABASE_URL: at(name),
  CITY_PUBLIC_URL: "http://localhost:3223",
  CITY_SECRET: "only-for-tests-only-for-tests-only-for-tests",
  CITY_OWNER_EMAILS: "owner@example.com",
  CITY_PROXY_HOPS: "0",
  CITY_EMAIL_FOLDER: mail,
  RESEND_API_KEY: "",
};
const run = (args) => spawnSync(process.execPath, args, { cwd: city, env, stdio: "inherit" }).status ?? 1;
const args = process.argv.slice(2);
const modules = path.join(city, "..", "node_modules");
const admin = new Client({ connectionString: at("postgres") });
await admin.connect();
await admin.query(`CREATE DATABASE ${name}`);
let status = 1;
try {
  status =
    (args.includes("--no-build") ? 0 : run([path.join(modules, "next/dist/bin/next"), "build"])) ||
    run(["--import", "./tests/support/register.mjs", "scripts/migrate.mts"]) ||
    run([path.join(modules, "@playwright/test/cli.js"), "test", ...args.filter((a) => a !== "--no-build")]);
} finally {
  await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
  await admin.end();
  rmSync(mail, { recursive: true, force: true });
}
process.exit(status);
