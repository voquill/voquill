import type { CustomFetch } from "./types";

export type GatewayKeyCheckArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export function createGatewayKeyCheck(name: string, baseUrl: string) {
  return async ({
    apiKey,
    customFetch = globalThis.fetch,
  }: GatewayKeyCheckArgs): Promise<boolean> => {
    const key = apiKey.trim();
    if (!key) throw new Error(`${name} API key is required.`);

    const response = await customFetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!response.ok) {
      throw new Error(
        `${name} API error: ${response.status} ${response.statusText}`,
      );
    }

    const body = await response.json().catch(() => null);
    if (body?.error) {
      throw new Error(`${name} API error: model list request failed`);
    }
    if (!Array.isArray(body?.data)) {
      throw new Error(`${name} API error: Invalid model list`);
    }
    return true;
  };
}
