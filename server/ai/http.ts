import "server-only";
import { AIProviderError, codeForStatus } from "./errors";
import type { ProviderId } from "./types";

/** Default request timeout. Cloud providers always use it; only the local provider may override it. */
export const REQUEST_TIMEOUT_MS = 90_000;
const MAX_DETAIL_LENGTH = 300;

/**
 * POSTs JSON to a provider and returns the parsed body, converting every
 * failure (network, timeout, HTTP status, invalid JSON) to AIProviderError.
 * Headers (which carry API keys) are never logged or included in errors.
 */
export async function postJson(
  provider: ProviderId,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new AIProviderError(timedOut ? "timeout" : "unavailable", {
      provider,
      detail: error instanceof Error ? error.message.slice(0, MAX_DETAIL_LENGTH) : null,
    });
  }

  const raw = await response.text().catch(() => "");
  if (!response.ok) {
    throw new AIProviderError(codeForStatus(response.status), {
      provider,
      status: response.status,
      detail: raw.slice(0, MAX_DETAIL_LENGTH),
    });
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new AIProviderError("bad_response", { provider, status: response.status });
  }
}

/** Narrow helpers for reading untrusted JSON without `any`. */
export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
