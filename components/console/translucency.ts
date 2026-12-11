import { DEFAULT_TRANSLUCENCY, TRANSLUCENCY_LEVELS, type TranslucencyLevel } from "@/lib/design/tokens";

/** Where the chosen level is kept (per browser). */
export const TRANSLUCENCY_KEY = "evolution-engine:translucency";

export function isTranslucencyLevel(value: unknown): value is TranslucencyLevel {
  return typeof value === "string" && (TRANSLUCENCY_LEVELS as readonly string[]).includes(value);
}

/**
 * Runs in <head> before the page paints, so the stored level applies with no
 * flash. Storage may be blocked: then the default (Medium) stays.
 */
export const TRANSLUCENCY_BOOT_SCRIPT = `try{var l=window.localStorage.getItem(${JSON.stringify(TRANSLUCENCY_KEY)});if(${JSON.stringify([...TRANSLUCENCY_LEVELS])}.indexOf(l)>-1)document.documentElement.setAttribute("data-translucency",l)}catch(e){}`;

export { DEFAULT_TRANSLUCENCY };
