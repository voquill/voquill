import type { CustomFetch } from "./types";

export const TRUSTEDROUTER_BASE_URL = "https://api.trustedrouter.com/v1";

export const TRUSTEDROUTER_MODELS = [
  "deepseek/deepseek-v4-flash",
  "openai/gpt-6.2-sol",
  "anthropic/claude-sonnet-5.5",
  "google/gemini-3.8-flash",
  "x-ai/grok-4.7",
  "z-ai/glm-5.3-flash",
] as const;
export type TrustedRouterModel = (typeof TRUSTEDROUTER_MODELS)[number];

export const TRUSTEDROUTER_DEFAULT_MODEL: TrustedRouterModel =
  "deepseek/deepseek-v4-flash";

export type TrustedRouterTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

// The TrustedRouter model list is public, so only /key can reject a bad key.
export const trustedrouterTestIntegration = async ({
  apiKey,
  customFetch = globalThis.fetch,
}: TrustedRouterTestIntegrationArgs): Promise<boolean> => {
  const response = await customFetch(`${TRUSTEDROUTER_BASE_URL}/key`, {
    headers: { Authorization: `Bearer ${apiKey.trim()}` },
  });

  if (!response.ok) {
    throw new Error(
      `TrustedRouter API error: ${response.status} ${response.statusText}`,
    );
  }

  return true;
};
