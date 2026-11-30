import type { CustomFetch } from "./types";

export const WORLDROUTER_BASE_URL = "https://inference-api.worldrouter.ai/v1";

export const WORLDROUTER_MODELS = [
  "deepseek-v4-flash",
  "claude-sonnet-5-5",
  "gemini-4-neon",
] as const;
export type WorldRouterModel = (typeof WORLDROUTER_MODELS)[number];

export const WORLDROUTER_DEFAULT_MODEL: WorldRouterModel = "deepseek-v4-flash";

export type WorldRouterTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export const worldrouterTestIntegration = async ({
  apiKey,
  customFetch = globalThis.fetch,
}: WorldRouterTestIntegrationArgs): Promise<boolean> => {
  const response = await customFetch(`${WORLDROUTER_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey.trim()}` },
  });

  if (!response.ok) {
    throw new Error(
      `WorldRouter API error: ${response.status} ${response.statusText}`,
    );
  }

  return true;
};
