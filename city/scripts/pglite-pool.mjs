// Trial only: makes PGlite (PostgreSQL inside this one process) look like the `pg` pool the City uses, so the
// City itself has no trial code. PGlite has a single connection, so whoever holds it finishes first.
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

export async function openPool(folder) {
  mkdirSync(folder, { recursive: true });
  const db = await PGlite.create(folder);
  let free = Promise.resolve();
  /** Waits for a turn; the returned function ends it. */
  const turn = async () => {
    const before = free;
    let done = () => {};
    free = new Promise((resolve) => (done = resolve));
    await before;
    return done;
  };
  const run = async (query, values) => {
    const [text, params] = typeof query === "string" ? [query, values] : [query.text, query.values ?? values];
    // Like `pg`, several statements are allowed only without parameters.
    const result = params?.length ? await db.query(text, params.map((v) => (typeof v === "number" ? String(v) : v))) : ((await db.exec(text)).at(-1) ?? { rows: [], fields: [] });
    return { ...result, rowCount: result.rows.length || result.affectedRows || 0 };
  };
  const once = async (query, values) => {
    const done = await turn();
    try {
      return await run(query, values);
    } finally {
      done();
    }
  };
  return {
    query: once,
    connect: async () => {
      const done = await turn();
      return { query: run, release: done };
    },
    on() {},
    async end() {
      await free;
      await db.close();
    },
  };
}
