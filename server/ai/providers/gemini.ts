import "server-only";
import { AIProviderError } from "../errors";
import { asArray, asNumber, asRecord, postJson } from "../http";
import type { GenerateRequest, GenerateResult, ProviderAdapter } from "../types";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

/** Google Gemini generateContent adapter. The key travels in a header, never the URL. */
export function createGeminiProvider(apiKey: string, model: string): ProviderAdapter {
  const endpoint = `${BASE_URL}/${encodeURIComponent(model)}:generateContent`;

  return {
    id: "gemini",
    label: "Google Gemini",
    model,
    async generate(request: GenerateRequest): Promise<GenerateResult> {
      const body = await postJson(
        "gemini",
        endpoint,
        { "x-goog-api-key": apiKey },
        {
          systemInstruction: { parts: [{ text: request.system }] },
          contents: request.messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: { maxOutputTokens: request.maxOutputTokens },
        },
      );

      const data = asRecord(body);
      const candidate = asRecord(asArray(data?.candidates)[0]);
      const text = asArray(asRecord(candidate?.content)?.parts)
        .map((part) => asRecord(part)?.text)
        .filter((part): part is string => typeof part === "string")
        .join("");
      if (!text) throw new AIProviderError("bad_response", { provider: "gemini" });

      const usage = asRecord(data?.usageMetadata);
      return {
        text,
        provider: "gemini",
        model: typeof data?.modelVersion === "string" ? data.modelVersion : model,
        usage: {
          inputTokens: asNumber(usage?.promptTokenCount),
          outputTokens: asNumber(usage?.candidatesTokenCount),
        },
        truncated: candidate?.finishReason === "MAX_TOKENS",
      };
    },
  };
}
