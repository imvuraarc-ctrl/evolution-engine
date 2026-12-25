import "server-only";
import { AIProviderError } from "../errors";
import { asArray, asNumber, asRecord, postJson, REQUEST_TIMEOUT_MS } from "../http";
import type { GenerateRequest, GenerateResult, ProviderAdapter, ProviderId } from "../types";

type Options = {
  id: Extract<ProviderId, "openai" | "local">;
  label: string;
  /** Base URL ending in /v1, e.g. https://api.openai.com/v1 or http://localhost:11434/v1 */
  baseUrl: string;
  apiKey: string | null;
  model: string;
  /**
   * Field that caps output length. OpenAI uses `max_completion_tokens`;
   * local runtimes such as Ollama only honour the older `max_tokens`.
   */
  tokenLimitField?: "max_completion_tokens" | "max_tokens";
  /** Request timeout. Defaults to the shared cloud timeout. */
  timeoutMs?: number;
  /** Send `response_format` (json_object, or json_schema with a schema) when a request asks for JSON. */
  jsonMode?: boolean;
  /** Ask a model that thinks before it answers to skip that: thinking uses up the reply limit and can leave the answer empty. */
  thinkingOff?: boolean;
};

/**
 * Chat Completions adapter. Serves OpenAI and any OpenAI-compatible local
 * runtime (Ollama, LM Studio, llama.cpp server, vLLM) via a base URL.
 */
export function createOpenAICompatibleProvider(options: Options): ProviderAdapter {
  const {
    id,
    label,
    baseUrl,
    apiKey,
    model,
    tokenLimitField = "max_completion_tokens",
    timeoutMs = REQUEST_TIMEOUT_MS,
    jsonMode = false,
    thinkingOff = false,
  } = options;
  const endpoint = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;

  return {
    id,
    label,
    model,
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const payload: Record<string, unknown> = {
        model,
        [tokenLimitField]: request.maxOutputTokens,
        messages: [
          { role: "system", content: request.system },
          ...request.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      };
      // JSON mode constrains syntax only; a schema also constrains the structure. Callers still validate.
      if (jsonMode && request.responseFormat === "json") payload.response_format = { type: "json_object" };
      else if (jsonMode && typeof request.responseFormat === "object") {
        const { name, schema } = request.responseFormat;
        payload.response_format = { type: "json_schema", json_schema: { name, strict: true, schema } };
      }

      if (thinkingOff) payload.reasoning_effort = "none";

      const body = await postJson(id, endpoint, apiKey ? { authorization: `Bearer ${apiKey}` } : {}, payload, timeoutMs);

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
