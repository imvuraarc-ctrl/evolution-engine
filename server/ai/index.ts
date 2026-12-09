import "server-only";
import { resolveActiveProvider } from "./config";
import { createAnthropicProvider } from "./providers/anthropic";
import { createGeminiProvider } from "./providers/gemini";
import { createOpenAICompatibleProvider } from "./providers/openai-compatible";
import type { AIProvider } from "./types";

export { describeConfiguration } from "./config";
export { AIProviderError } from "./errors";
export type { AIProvider, ChatTurn, GenerateRequest, GenerateResult, ProviderId } from "./types";

/**
 * Returns the configured provider, or null when AI is not set up.
 * Adding a provider means writing one adapter and one case here.
 */
export function getActiveProvider(): AIProvider | null {
  const resolved = resolveActiveProvider();
  if (!resolved) return null;
  const { status, apiKey, baseUrl } = resolved;
  const model = status.model!;

  switch (status.id) {
    case "anthropic":
      return createAnthropicProvider(apiKey!, model);
    case "gemini":
      return createGeminiProvider(apiKey!, model);
    case "openai":
      return createOpenAICompatibleProvider({ id: "openai", label: "OpenAI", baseUrl: baseUrl!, apiKey, model });
    case "local":
      return createOpenAICompatibleProvider({ id: "local", label: "Local model", baseUrl: baseUrl!, apiKey, model });
  }
}
