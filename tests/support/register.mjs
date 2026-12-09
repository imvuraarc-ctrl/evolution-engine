// Test-only module resolution so Node's built-in test runner can load the
// app's TypeScript sources directly (Node strips the types itself):
// - "@/..." maps to the project root, as in tsconfig "paths";
// - extensionless relative and directory imports resolve to .ts / .tsx / index.ts;
// - "server-only" (provided by Next.js at build time) becomes an empty module;
// - "next/cache" becomes a module whose `io()` does nothing.
// No dependencies; never loaded by the app.
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = pathToFileURL(path.resolve(import.meta.dirname, "..", "..") + path.sep);
const EXTENSIONS = [".ts", ".tsx", "/index.ts"];
const RETRYABLE = new Set(["ERR_MODULE_NOT_FOUND", "ERR_UNSUPPORTED_DIR_IMPORT"]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    // Services call `io()` to mark reads as request-time; outside Next.js it has nothing to do.
    if (specifier === "next/cache") {
      return { url: "data:text/javascript,export async function io() {}", shortCircuit: true };
    }

    const target = specifier.startsWith("@/") ? new URL(specifier.slice(2), root).href : specifier;
    try {
      return nextResolve(target, context);
    } catch (error) {
      if (!RETRYABLE.has(error?.code) || path.extname(target)) throw error;
      for (const extension of EXTENSIONS) {
        try {
          return nextResolve(target + extension, context);
        } catch {
          // try the next candidate
        }
      }
      throw error;
    }
  },
  // The app's .ts files are ES modules; saying so avoids Node's re-parse warning.
  load(url, context, nextLoad) {
    if (url.startsWith(root.href) && /\.tsx?$/.test(url) && !url.includes("/node_modules/")) {
      return nextLoad(url, { ...context, format: "module-typescript" });
    }
    return nextLoad(url, context);
  },
});
