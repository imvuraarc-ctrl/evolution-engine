// Lets Node run the City's TypeScript directly: "@city/..." is this app, "@/..." is the shared design and
// domain code one folder up (the engine's own loader handles that part, "server-only" included).
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import "../../../tests/support/register.mjs";

const city = pathToFileURL(path.resolve(import.meta.dirname, "..", "..") + path.sep);
registerHooks({
  resolve: (specifier, context, next) => next(specifier.startsWith("@city/") ? new URL(specifier.slice(6), city).href : specifier, context),
});
