import "server-only";
import { AIProviderError } from "../errors";
import { asArray, asNumber, asRecord, postJson } from "../http";
import type { AIProvider, GenerateRequest, GenerateResult, ProviderId } from "../types";

type Options = {
  id: Extract<ProviderId, "openai" | "local">;
  label: string;
  /** Base URL ending in /v1, e.g. https://api.openai.com/v1 or http://localhost:11434/v1 */
  baseUrl: string;
  apiKey: string | null;
  model: string;
};

/**
 * Chat Completions adapter. Serves OpenAI and any OpenAI-compatible local
 * runtime (Ollama, LM Studio, llama.cpp server, vLLM) via a base URL.
 */
export function createOpenAICompatibleProvider(options: Options): AIProvider {
  const { id, label, baseUrl, apiKey, model } = options;
  const endpoint = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;

  return {
    id,
    label,
    model,
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const body = await postJson(id, endpoint, apiKey ? { authorization: `Bearer ${apiKey}` } : {}, {
        model,
        max_completion_tokens: request.maxOutputTokens,
        messages: [
          { role: "system", content: request.system },
          ...request.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      });

      const data = asRecord(body);
      const choice = asRecord(asArray(data?.choices)[0]);
      const message = asRecord(choice?.message);
      const text = typeof message?.content === "string" ? message.content : "";
      if (!text) throw new AIProviderError("bad_response", { provider: id });

      const usage = asRecord(data?.usage);
      return {
        text,
        provider: id,
        model: typeof data?.model === "string" ? data.model : model,
        usage: {
          inputTokens: asNumber(usage?.prompt_tokens),
          outputTokens: asNumber(usage?.completion_tokens),
        },
        truncated: choice?.finish_reason === "length",
      };
    },
  };
}
