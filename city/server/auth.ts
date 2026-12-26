import "server-only";
import { passkey } from "@better-auth/passkey";
import { APIError, betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { config } from "./config";
import { pool } from "./db";
import { codeEmail, sendEmail } from "./email";
import { claimInvitation, finishJoining, maySendCode } from "./joining";
import { fingerprint } from "./secrets";

export const CODE_MINUTES = 10;

/**
 * Sign-in: an emailed code, then a passkey if the person wants one. No passwords exist.
 *
 * Better Auth keeps the sessions, codes and passkeys. What it may do is held in three places here: no code is
 * sent to an address that has neither an account nor a finished join ticket; no account is made without using
 * up an invitation; and no session starts for a suspended account.
 */
function build() {
  const { publicUrl, secret, secure } = config();
  return betterAuth({
    appName: "Evo Engine",
    baseURL: publicUrl.origin,
    secret,
    trustedOrigins: [publicUrl.origin],
    database: pool(),
    telemetry: { enabled: false },
    // Our own limits (limits.ts) cover every way in, including calls that never pass the library's router.
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: secure,
      cookiePrefix: "city",
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure },
      ipAddress: { disableIpTracking: true },
    },
    session: { expiresIn: 30 * 86_400, updateAge: 86_400 },
    user: {
      additionalFields: {
        status: { type: "string", required: true, defaultValue: "active", input: false },
        // The hook below sets it, and the database refuses an account without it.
        adultConfirmedAt: { type: "date", required: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const adultConfirmedAt = await claimInvitation(pool(), user.email);
            if (!adultConfirmedAt) throw new APIError("FORBIDDEN", { message: "An invitation is needed." });
            return { data: { ...user, name: "", image: null, status: "active", adultConfirmedAt } };
          },
          after: async (user) => finishJoining(pool(), user.email, user.id),
        },
      },
      session: {
        create: {
          before: async (session) => {
            const { rows } = await pool().query<{ status: string }>('SELECT status FROM "user" WHERE id = $1', [session.userId]);
            if (rows[0]?.status !== "active") throw new APIError("FORBIDDEN", { message: "This account can't sign in." });
            // Which device and network somebody used is not ours to keep.
            return { data: { ...session, ipAddress: null, userAgent: null } };
          },
        },
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_MINUTES * 60,
        allowedAttempts: 3,
        storeOTP: { hash: async (code) => fingerprint("code", code) },
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "sign-in" || !(await maySendCode(pool(), email))) return;
          await sendEmail(codeEmail(email, otp, publicUrl));
        },
      }),
      passkey({ rpID: publicUrl.hostname, rpName: "Evo Engine", origin: publicUrl.origin, authenticatorSelection: { residentKey: "required", userVerification: "required" } }),
      nextCookies(), // last, so cookies set by server actions reach the browser
    ],
  });
}

let cached: ReturnType<typeof build> | null = null;
export const auth = () => (cached ??= build());

/** The only sign-in routes the browser may call directly. Everything else in the library stays closed. */
export const OPEN_AUTH_ROUTES: ReadonlySet<string> = new Set([
  "GET /api/auth/passkey/generate-register-options",
  "POST /api/auth/passkey/verify-registration",
  "GET /api/auth/passkey/generate-authenticate-options",
  "POST /api/auth/passkey/verify-authentication",
]);
