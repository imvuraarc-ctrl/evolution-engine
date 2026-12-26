import "server-only";
import { Pool, type PoolClient } from "pg";
import { config } from "./config";

const shared = globalThis as { cityPool?: Pool };

/** One pool per process (kept across hot reloads in development). */
export function pool(): Pool {
  if (!shared.cityPool) {
    shared.cityPool = new Pool({ connectionString: config().databaseUrl, max: 10, connectionTimeoutMillis: 10_000, statement_timeout: 15_000 });
    // A dropped idle connection is replaced on the next query; it must not stop the app.
    shared.cityPool.on("error", () => console.error("A database connection was lost."));
  }
  return shared.cityPool;
}

export type Db = Pick<Pool, "query">;

export async function transaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
