import type { CustomFetch } from "./types";

export const REQUESTY_BASE_URL = "https://router.requesty.ai/v1";

export const REQUESTY_MODELS = [
  "openai/gpt-4o-mini",
  "openai/gpt-5.4-mini",
  "anthropic/claude-haiku-4-5",
  "google/gemini-2.5-flash",
] as const;
export type RequestyModel = (typeof REQUESTY_MODELS)[number];

export const REQUESTY_DEFAULT_MODEL: RequestyModel = "openai/gpt-4o-mini";

export type RequestyTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export const requestyTestIntegration = async ({
  apiKey,
  customFetch = globalThis.fetch,
}: RequestyTestIntegrationArgs): Promise<boolean> => {
  const response = await customFetch(`${REQUESTY_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey.trim()}` },
  });

  if (!response.ok) {
    throw new Error(
      `Requesty API error: ${response.status} ${response.statusText}`,
    );
  }

  return true;
};
