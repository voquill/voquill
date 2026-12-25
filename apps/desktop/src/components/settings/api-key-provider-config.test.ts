import { beforeEach, describe, expect, it, vi } from "vitest";

const tauriFetch = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: tauriFetch }));

import type { SettingsApiKey } from "../../state/settings.state";
import { getProviderFormConfig } from "./api-key-provider-config";

const openaiCompatibleKey = (
  overrides: Partial<SettingsApiKey>,
): SettingsApiKey => ({
  id: "key",
  name: "Local server",
  provider: "openai-compatible",
  createdAt: "2026-01-01T00:00:00.000Z",
  keyFull: null,
  baseUrl: "http://localhost:8000",
  includeV1Path: null,
  ...overrides,
});

const testIntegration = (apiKey: SettingsApiKey) =>
  getProviderFormConfig("openai-compatible", "post-processing").testIntegration(
    apiKey,
    "post-processing",
  );

describe("OpenAI Compatible connection test", () => {
  beforeEach(() => {
    tauriFetch.mockReset();
    tauriFetch.mockImplementation(
      async () =>
        new Response(JSON.stringify({ object: "list", data: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
  });

  const requestedUrl = () => String(tauriFetch.mock.calls[0]?.[0]);

  it("lists models at the same /v1 URL that requests use, through the Tauri HTTP plugin", async () => {
    await expect(testIntegration(openaiCompatibleKey({}))).resolves.toBe(true);

    expect(requestedUrl()).toBe("http://localhost:8000/v1/models");
  });

  it("does not add /v1 when the key has it turned off", async () => {
    await testIntegration(
      openaiCompatibleKey({
        baseUrl: "http://localhost:8000/openai/",
        includeV1Path: false,
      }),
    );

    expect(requestedUrl()).toBe("http://localhost:8000/openai/models");
  });
});
