import type { CustomFetch } from "./types";

export const MORSE_BASE_URL = "https://inference.trymorse.ai/v1";

export const MORSE_MODELS = [
  "z-ai/glm-5.3-flash-uncensored",
  "deepseek-ai/deepseek-v4.1-flash-uncensored",
  "google/gemma-4-26b-a4b-uncensored",
  "moonshotai/kimi-k3.1-pro-uncensored",
  "z-ai/glm-5.3-flash",
  "deepseek/deepseek-v4.1-flash",
] as const;
export type MorseModel = (typeof MORSE_MODELS)[number];

export const MORSE_DEFAULT_MODEL: MorseModel = "z-ai/glm-5.3-flash-uncensored";

export type MorseTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export const morseTestIntegration = async ({
  apiKey,
  customFetch = globalThis.fetch,
}: MorseTestIntegrationArgs): Promise<boolean> => {
  const response = await customFetch(`${MORSE_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey.trim()}` },
  });

  if (!response.ok) {
    throw new Error(
      `Morse API error: ${response.status} ${response.statusText}`,
    );
  }

  return true;
};
