import "server-only";

/**
 * Provider-independent contract for text generation. Business logic talks
 * only to `AIProvider`; each vendor adapter translates to its own API.
 */

export const PROVIDER_IDS = ["anthropic", "openai", "gemini", "local"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type GenerateRequest = {
  /** Instructions and workspace context. */
  system: string;
  /** Conversation so far, oldest first. Must end with a user turn. */
  messages: ChatTurn[];
  maxOutputTokens: number;
};

export type GenerateResult = {
  text: string;
  provider: ProviderId;
  model: string;
  usage: { inputTokens: number | null; outputTokens: number | null };
  /** True when the model stopped because it hit `maxOutputTokens`. */
  truncated: boolean;
};

export interface AIProvider {
  readonly id: ProviderId;
  readonly label: string;
  readonly model: string;
  generate(request: GenerateRequest): Promise<GenerateResult>;
}
