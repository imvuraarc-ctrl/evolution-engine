import "server-only";
import { AIProviderError } from "../errors";
import { asArray, asNumber, asRecord, postJson } from "../http";
import type { GenerateRequest, GenerateResult, ProviderAdapter } from "../types";

const ENDPOINT = "https://api.anthropic.com/v1/messages";
const API_VERSION = "2023-06-01";

/** Anthropic Messages API adapter. */
export function createAnthropicProvider(apiKey: string, model: string): ProviderAdapter {
  return {
    id: "anthropic",
    label: "Anthropic",
    model,
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const body = await postJson(
        "anthropic",
        ENDPOINT,
        { "x-api-key": apiKey, "anthropic-version": API_VERSION },
        {
          model,
          max_tokens: request.maxOutputTokens,
          system: request.system,
          messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
        },
      );

      const data = asRecord(body);
      const text = asArray(data?.content)
        .map((block) => asRecord(block))
        .filter((block) => block?.type === "text" && typeof block.text === "string")
        .map((block) => block!.text as string)
        .join("");
      if (!data || !text) throw new AIProviderError("bad_response", { provider: "anthropic" });

      const usage = asRecord(data.usage);
      return {
        text,
        provider: "anthropic",
        model: typeof data.model === "string" ? data.model : model,
        usage: { inputTokens: asNumber(usage?.input_tokens), outputTokens: asNumber(usage?.output_tokens) },
        truncated: data.stop_reason === "max_tokens",
      };
    },
  };
}
