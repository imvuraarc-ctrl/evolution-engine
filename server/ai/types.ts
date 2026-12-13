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
  /**
   * Asks for a JSON object where the provider supports a JSON output mode
   * (currently only the local provider). With a schema, the local provider
   * asks the runtime to keep the reply to exactly that structure (Ollama's
   * structured outputs). A hint only: providers without support ignore it,
   * and callers must still validate the output.
   */
  responseFormat?: "json" | JsonSchemaFormat;
};

/** A named JSON schema the reply must follow (structured outputs). */
export type JsonSchemaFormat = { name: string; schema: Record<string, unknown> };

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
  /** The model's context window in tokens (prompt and reply together), from configuration. */
  readonly contextWindow: number;
  generate(request: GenerateRequest): Promise<GenerateResult>;
}

/** What a vendor adapter builds; the factory adds the configured context window. */
export type ProviderAdapter = Omit<AIProvider, "contextWindow">;
