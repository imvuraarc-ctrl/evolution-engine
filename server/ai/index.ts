import "server-only";
import { resolveActiveProvider, resolveProviderById } from "./config";
import { createAnthropicProvider } from "./providers/anthropic";
import { createGeminiProvider } from "./providers/gemini";
import { createOpenAICompatibleProvider } from "./providers/openai-compatible";
import type { AIProvider, ProviderAdapter, ProviderId } from "./types";

export { describeConfiguration } from "./config";
export { AIProviderError } from "./errors";
export type { AIProvider, ChatTurn, GenerateRequest, GenerateResult, ProviderId } from "./types";

type Settings = NonNullable<ReturnType<typeof resolveActiveProvider>>;

/** Adding a provider means writing one adapter and one case here. */
function build(settings: Settings, model: string): AIProvider {
  return { ...adapter(settings, model), contextWindow: settings.contextWindow };
}

function adapter({ status, apiKey, baseUrl, timeoutMs }: Settings, model: string): ProviderAdapter {
  switch (status.id) {
    case "anthropic":
      return createAnthropicProvider(apiKey!, model);
    case "gemini":
      return createGeminiProvider(apiKey!, model);
    case "openai":
      return createOpenAICompatibleProvider({ id: "openai", label: "OpenAI", baseUrl: baseUrl!, apiKey, model });
    case "local":
      // Local runtimes (e.g. Ollama) honour max_tokens, support JSON mode, and may need a longer timeout.
      return createOpenAICompatibleProvider({
        id: "local",
        label: "Local model",
        baseUrl: baseUrl!,
        apiKey,
        model,
        tokenLimitField: "max_tokens",
        timeoutMs: timeoutMs ?? undefined,
        jsonMode: true,
        thinkingOff: process.env.LOCAL_AI_THINKING?.trim() === "off",
      });
  }
}

/** The workspace's configured provider, or null when AI is not set up. */
export function getActiveProvider(): AIProvider | null {
  const resolved = resolveActiveProvider();
  return resolved ? build(resolved, resolved.status.model!) : null;
}

/**
 * Provider for a given choice: `null` means the workspace default. A model
 * override replaces the provider's configured model.
 */
export function getProviderFor(
  id: ProviderId | null,
  modelOverride: string | null,
): { ok: true; provider: AIProvider } | { ok: false; reason: string } {
  const resolved = id ? resolveProviderById(id) : resolveActiveProvider();
  if (!resolved) {
    return { ok: false, reason: "No AI provider is configured. Set EVOLUTION_AI_PROVIDER and its API key on the server." };
  }
  if ("reason" in resolved) return { ok: false, reason: resolved.reason };
  const model = modelOverride ?? resolved.status.model;
  if (!model) return { ok: false, reason: `${resolved.status.label} has no model configured.` };
  return { ok: true, provider: build(resolved, model) };
}
