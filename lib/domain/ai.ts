/**
 * Secret-free description of AI provider configuration, safe to send to
 * the browser. API keys never appear here — only whether they are set.
 */

export type ProviderStatus = {
  id: "anthropic" | "openai" | "gemini" | "local";
  label: string;
  /** All required settings are present. */
  configured: boolean;
  model: string | null;
  /** Environment variable names that still need values. */
  missing: string[];
  /** Short setup hint. */
  hint: string;
};

export type AIConfiguration = {
  /** Value of EVOLUTION_AI_PROVIDER, if valid. */
  selected: ProviderStatus["id"] | null;
  /** Problem with the selection, shown to the user. */
  issue: string | null;
  /** The provider that will answer, or null when AI is unavailable. */
  active: ProviderStatus | null;
  providers: ProviderStatus[];
};
