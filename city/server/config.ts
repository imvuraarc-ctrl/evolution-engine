import "server-only";

/** The City's settings, read once and checked, so a missing or unsafe one stops the app instead of surprising anybody. */
export type CityConfig = {
  databaseUrl: string;
  publicUrl: URL;
  secure: boolean;
  secret: string;
  ownerEmails: ReadonlySet<string>;
  proxyHops: number;
  email: { kind: "resend"; key: string; from: string } | { kind: "folder"; path: string };
};

const isOwnComputer = (url: URL) => ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);

export function readConfig(env: Record<string, string | undefined>): CityConfig {
  const value = (name: string) => env[name]?.trim() || null;
  const need = (name: string) => {
    const found = value(name);
    if (!found) throw new Error(`${name} is not set (see city/.env.example).`);
    return found;
  };
  const publicUrl = new URL(need("CITY_PUBLIC_URL"));
  const secure = publicUrl.protocol === "https:";
  if (!secure && !isOwnComputer(publicUrl)) throw new Error("CITY_PUBLIC_URL must start with https:// unless it is this computer.");
  const secret = need("CITY_SECRET");
  if (secret.length < 32) throw new Error("CITY_SECRET must be at least 32 characters.");
  const hops = Number(value("CITY_PROXY_HOPS") ?? "0");
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) throw new Error("CITY_PROXY_HOPS must be a whole number from 0 to 5.");

  const folder = value("CITY_EMAIL_FOLDER");
  // Emails hold sign-in codes: writing them to a folder is only for trying the app on your own computer.
  if (folder && !isOwnComputer(publicUrl)) throw new Error("CITY_EMAIL_FOLDER only works on this computer.");
  return {
    databaseUrl: need("CITY_DATABASE_URL"),
    publicUrl,
    secure,
    secret,
    ownerEmails: new Set((value("CITY_OWNER_EMAILS") ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)),
    proxyHops: hops,
    email: folder ? { kind: "folder", path: folder } : { kind: "resend", key: need("RESEND_API_KEY"), from: need("CITY_EMAIL_FROM") },
  };
}

let cached: CityConfig | null = null;
export function config(): CityConfig {
  return (cached ??= readConfig(process.env));
}
