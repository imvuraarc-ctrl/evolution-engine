// npm test: runs the City's tests on a real PostgreSQL. Each run makes its own database and drops it after.
// Set CITY_TEST_SERVER to a PostgreSQL where databases may be created, e.g. postgres://user:password@127.0.0.1:5432
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Client } from "pg";

const server = process.env.CITY_TEST_SERVER;
if (!server) {
  console.error("Not run: set CITY_TEST_SERVER to a PostgreSQL address first (see city/README.md).");
  process.exit(1);
}
const city = path.resolve(import.meta.dirname, "..", "..");
const name = `city_test_${process.pid}_${Date.now()}`;
const at = (database) => Object.assign(new URL(server), { pathname: `/${database}` }).href;
const admin = new Client({ connectionString: at("postgres") });
await admin.connect();
await admin.query(`CREATE DATABASE ${name}`);
const mail = mkdtempSync(path.join(tmpdir(), "city-mail-"));
let status = 1;
try {
  const only = process.argv.slice(2);
  const files = readdirSync(path.join(city, "tests")).filter((f) => f.endsWith(".test.mts") && (!only.length || only.some((o) => f.includes(o)))).map((f) => path.join("tests", f));
  // One file at a time: they share the database.
  const run = spawnSync(process.execPath, ["--import", "./tests/support/register.mjs", "--test", "--test-concurrency=1", ...files], {
    cwd: city,
    stdio: "inherit",
    env: {
      ...process.env,
      CITY_DATABASE_URL: at(name),
      CITY_PUBLIC_URL: "http://localhost:3200",
      CITY_SECRET: "only-for-tests-only-for-tests-only-for-tests",
      CITY_OWNER_EMAILS: "owner@example.com",
      CITY_PROXY_HOPS: "0",
      CITY_EMAIL_FOLDER: mail,
      RESEND_API_KEY: "",
    },
  });
  status = run.status ?? 1;
} finally {
  await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
  await admin.end();
  rmSync(mail, { recursive: true, force: true });
}
process.exit(status);
