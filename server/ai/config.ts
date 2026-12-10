import "server-only";
import type { AIConfiguration, ProviderStatus } from "@/lib/domain/ai";
import { REQUEST_TIMEOUT_MS } from "./http";
import { PROVIDER_IDS, type ProviderId } from "./types";

/**
 * Reads AI settings from server-side environment variables only. Nothing
 * here is exposed to the browser except through `describeConfiguration`,
 * which reports which variables are set — never their values.
 *
 * A provider is used only when EVOLUTION_AI_PROVIDER explicitly selects it,
 * so an API key that happens to be set globally never triggers spending.
 */

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

/** Bounds for LOCAL_AI_TIMEOUT_MS: long enough for CPU-only models, short enough that a hung server cannot block a request indefinitely. */
export const LOCAL_TIMEOUT_LIMITS = { min: 1_000, max: 600_000 } as const;

/**
 * Parses LOCAL_AI_TIMEOUT_MS. Unset means the shared default (null); a value
 * outside the bounds or not a whole number is invalid rather than silently ignored.
 */
export function parseLocalTimeout(raw: string | null): { ok: true; timeoutMs: number | null } | { ok: false } {
  if (raw === null) return { ok: true, timeoutMs: null };
  if (!/^\d+$/.test(raw)) return { ok: false };
  const value = Number(raw);
  return value >= LOCAL_TIMEOUT_LIMITS.min && value <= LOCAL_TIMEOUT_LIMITS.max ? { ok: true, timeoutMs: value } : { ok: false };
}

/**
 * The longest a single AI request may take with the current settings: the
 * shared timeout every cloud provider uses, or LOCAL_AI_TIMEOUT_MS when that
 * is valid and longer. Any agent may pin any provider, so this is the largest
 * timeout across all of them, not just the selected one.
 */
export function longestRequestTimeoutMs(): number {
  const local = parseLocalTimeout(env("LOCAL_AI_TIMEOUT_MS"));
  const localMs = local.ok && local.timeoutMs !== null ? local.timeoutMs : REQUEST_TIMEOUT_MS;
  return Math.max(REQUEST_TIMEOUT_MS, localMs);
}

/** Bounds for *_CONTEXT_TOKENS settings. */
export const CONTEXT_TOKEN_LIMITS = { min: 1_024, max: 2_000_000 } as const;

/**
 * Context windows (prompt + reply, in tokens) used when no *_CONTEXT_TOKENS
 * setting is given. Cloud values are deliberately conservative for current
 * models; the local default matches Ollama's own default of 4096, so it must
 * be raised to match OLLAMA_CONTEXT_LENGTH when that is set.
 */
export const DEFAULT_CONTEXT_TOKENS: Record<ProviderId, number> = {
  anthropic: 200_000,
  openai: 128_000,
  gemini: 128_000,
  local: 4_096,
};

/** Environment variable that overrides each provider's context window. */
export const CONTEXT_TOKENS_ENV: Record<ProviderId, string> = {
  anthropic: "ANTHROPIC_CONTEXT_TOKENS",
  openai: "OPENAI_CONTEXT_TOKENS",
  gemini: "GEMINI_CONTEXT_TOKENS",
  local: "LOCAL_AI_CONTEXT_TOKENS",
};

/**
 * Parses a *_CONTEXT_TOKENS value. Unset means the provider's default; a value
 * outside the bounds or not a whole number is invalid rather than silently ignored.
 */
export function parseContextTokens(raw: string | null, fallback: number): { ok: true; tokens: number } | { ok: false } {
  if (raw === null) return { ok: true, tokens: fallback };
  if (!/^\d+$/.test(raw)) return { ok: false };
  const value = Number(raw);
  return value >= CONTEXT_TOKEN_LIMITS.min && value <= CONTEXT_TOKEN_LIMITS.max ? { ok: true, tokens: value } : { ok: false };
}

type ResolvedProvider = {
  status: ProviderStatus;
  apiKey: string | null;
  baseUrl: string | null;
  /** Request timeout override. Only the local provider sets one; cloud providers use the shared default. */
  timeoutMs: number | null;
  /** The model's context window in tokens (prompt and reply together). */
  contextWindow: number;
};

/** The context window for a provider, and the variable to report when its setting is invalid. */
function contextFor(id: ProviderId): { tokens: number; invalid: string | null } {
  const parsed = parseContextTokens(env(CONTEXT_TOKENS_ENV[id]), DEFAULT_CONTEXT_TOKENS[id]);
  return parsed.ok ? { tokens: parsed.tokens, invalid: null } : { tokens: DEFAULT_CONTEXT_TOKENS[id], invalid: CONTEXT_TOKENS_ENV[id] };
}

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

function isHttpUrl(value: string | null): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function resolve(id: ProviderId): ResolvedProvider {
  switch (id) {
    case "anthropic": {
      const apiKey = env("ANTHROPIC_API_KEY");
      const model = env("ANTHROPIC_MODEL") ?? DEFAULT_ANTHROPIC_MODEL;
      const context = contextFor(id);
      const missing = [!apiKey && "ANTHROPIC_API_KEY", context.invalid].filter((v): v is string => Boolean(v));
      return {
        apiKey,
        baseUrl: null,
        timeoutMs: null,
        contextWindow: context.tokens,
        status: {
          id,
          label: "Anthropic",
          configured: missing.length === 0,
          model,
          missing,
          hint: `Claude models. ANTHROPIC_MODEL is optional (default ${DEFAULT_ANTHROPIC_MODEL}).`,
        },
      };
    }
    case "openai": {
      const apiKey = env("OPENAI_API_KEY");
      const model = env("OPENAI_MODEL");
      const context = contextFor(id);
      const missing = [!apiKey && "OPENAI_API_KEY", !model && "OPENAI_MODEL", context.invalid].filter(
        (v): v is string => Boolean(v),
      );
      return {
        apiKey,
        baseUrl: "https://api.openai.com/v1",
        timeoutMs: null,
        contextWindow: context.tokens,
        status: {
          id,
          label: "OpenAI",
          configured: missing.length === 0,
          model,
          missing,
          hint: "OpenAI models. Set OPENAI_MODEL to the model ID you want to use.",
        },
      };
    }
    case "gemini": {
      const apiKey = env("GEMINI_API_KEY");
      const model = env("GEMINI_MODEL");
      const context = contextFor(id);
      const missing = [!apiKey && "GEMINI_API_KEY", !model && "GEMINI_MODEL", context.invalid].filter(
        (v): v is string => Boolean(v),
      );
      return {
        apiKey,
        baseUrl: null,
        timeoutMs: null,
        contextWindow: context.tokens,
        status: {
          id,
          label: "Google Gemini",
          configured: missing.length === 0,
          model,
          missing,
          hint: "Gemini models. Set GEMINI_MODEL to the model ID you want to use.",
        },
      };
    }
    case "local": {
      const baseUrl = env("LOCAL_AI_BASE_URL");
      const model = env("LOCAL_AI_MODEL");
      const timeout = parseLocalTimeout(env("LOCAL_AI_TIMEOUT_MS"));
      const context = contextFor(id);
      const missing = [
        !isHttpUrl(baseUrl) && "LOCAL_AI_BASE_URL",
        !model && "LOCAL_AI_MODEL",
        !timeout.ok && "LOCAL_AI_TIMEOUT_MS",
        context.invalid,
      ].filter((v): v is string => Boolean(v));
      return {
        apiKey: env("LOCAL_AI_API_KEY"),
        baseUrl,
        timeoutMs: timeout.ok ? timeout.timeoutMs : null,
        contextWindow: context.tokens,
        status: {
          id,
          label: "Local model",
          configured: missing.length === 0,
          model,
          missing,
          hint: "Any OpenAI-compatible server (Ollama, LM Studio, llama.cpp), e.g. http://127.0.0.1:11434/v1. Optional LOCAL_AI_TIMEOUT_MS: whole milliseconds from 1000 to 600000 (default 90000). Optional LOCAL_AI_CONTEXT_TOKENS: the model's context window, matching OLLAMA_CONTEXT_LENGTH (default 4096).",
        },
      };
    }
  }
}

function selectedProvider(): { selected: ProviderId | null; issue: string | null } {
  const raw = env("EVOLUTION_AI_PROVIDER")?.toLowerCase() ?? null;
  if (!raw) return { selected: null, issue: "EVOLUTION_AI_PROVIDER is not set." };
  if (!(PROVIDER_IDS as readonly string[]).includes(raw)) {
    return {
      selected: null,
      issue: `EVOLUTION_AI_PROVIDER must be one of: ${PROVIDER_IDS.join(", ")}.`,
    };
  }
  return { selected: raw as ProviderId, issue: null };
}

/** Secret-free summary for the UI. */
export function describeConfiguration(): AIConfiguration {
  const providers = PROVIDER_IDS.map((id) => resolve(id).status);
  const { selected, issue } = selectedProvider();
  const chosen = selected ? providers.find((p) => p.id === selected)! : null;

  if (chosen && !chosen.configured) {
    return {
      selected,
      issue: `${chosen.label} is selected but missing: ${chosen.missing.join(", ")}.`,
      active: null,
      providers,
    };
  }
  return { selected, issue, active: chosen, providers };
}

/** Full settings (including the key) for the selected provider — server use only. */
export function resolveActiveProvider(): ResolvedProvider | null {
  const { selected } = selectedProvider();
  if (!selected) return null;
  const resolved = resolve(selected);
  return resolved.status.configured ? resolved : null;
}

/**
 * Settings for a specific provider (used by agents that pin one). An agent
 * pinning a provider still requires the workspace to have opted in to AI
 * via EVOLUTION_AI_PROVIDER, so no key is ever used implicitly.
 */
export function resolveProviderById(id: ProviderId): ResolvedProvider | { missing: string[]; reason: string } {
  if (!selectedProvider().selected) {
    return { missing: ["EVOLUTION_AI_PROVIDER"], reason: "AI is switched off: EVOLUTION_AI_PROVIDER is not set." };
  }
  const resolved = resolve(id);
  if (!resolved.status.configured) {
    return {
      missing: resolved.status.missing,
      reason: `${resolved.status.label} is not configured (missing ${resolved.status.missing.join(", ")}).`,
    };
  }
  return resolved;
}
