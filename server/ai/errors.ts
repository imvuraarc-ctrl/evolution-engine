import "server-only";
import type { ProviderId } from "./types";

export type AIErrorCode =
  | "not_configured"
  | "auth"
  | "rate_limit"
  | "invalid_request"
  | "unavailable"
  | "timeout"
  | "bad_response"
  | "context_overflow";

const userMessages: Record<AIErrorCode, string> = {
  not_configured: "No AI provider is configured.",
  auth: "The AI provider rejected the API key. Check the key in your server environment.",
  rate_limit: "The AI provider is rate-limiting requests. Wait a moment and try again.",
  invalid_request: "The AI provider could not process this request.",
  unavailable: "The AI provider could not be reached. Check your connection and try again.",
  timeout: "The AI provider took too long to respond. Try again.",
  bad_response: "The AI provider returned a response that could not be read.",
  context_overflow: "This request is too large for the AI model's context window.",
};

/**
 * A provider failure, normalised across vendors. `message` is always safe
 * to show users: it never contains API keys, request bodies or raw vendor
 * payloads. Vendor detail is kept separately for server logs.
 */
export class AIProviderError extends Error {
  readonly code: AIErrorCode;
  readonly provider: ProviderId | null;
  readonly status: number | null;
  readonly detail: string | null;

  constructor(
    code: AIErrorCode,
    options: { provider?: ProviderId | null; status?: number | null; detail?: string | null } = {},
  ) {
    super(userMessages[code]);
    this.name = "AIProviderError";
    this.code = code;
    this.provider = options.provider ?? null;
    this.status = options.status ?? null;
    this.detail = options.detail ?? null;
  }

  get retryable(): boolean {
    return this.code === "rate_limit" || this.code === "unavailable" || this.code === "timeout";
  }
}

export function codeForStatus(status: number): AIErrorCode {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (status === 408 || status === 504) return "timeout";
  if (status >= 500) return "unavailable";
  return "invalid_request";
}
