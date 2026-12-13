import type { CustomFetch } from "./types";

export const ATLARA_BASE_URL = "https://api.atlara.ai/v1";

export const ATLARA_MODELS = [
  "DeepSeek-V4.1-Flash",
  "GLM-5.3",
  "qwen/qwen3.8-27b",
  "claude-haiku-5.5",
  "gemini-3.8-flash",
] as const;
export type AtlaraModel = (typeof ATLARA_MODELS)[number];

export const ATLARA_DEFAULT_MODEL: AtlaraModel = "DeepSeek-V4.1-Flash";

export type AtlaraTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export const atlaraTestIntegration = async ({
  apiKey,
  customFetch = globalThis.fetch,
}: AtlaraTestIntegrationArgs): Promise<boolean> => {
  const response = await customFetch(`${ATLARA_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey.trim()}` },
  });

  if (!response.ok) {
    throw new Error(
      `Atlara API error: ${response.status} ${response.statusText}`,
    );
  }

  return true;
};
