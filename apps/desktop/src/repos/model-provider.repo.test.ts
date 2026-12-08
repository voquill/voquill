import { beforeEach, describe, expect, it, vi } from "vitest";

const tauriFetch = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: tauriFetch }));

import {
  OllamaModelProviderRepo,
  OpenAICompatibleModelProviderRepo,
  SpeachesModelProviderRepo,
} from "./model-provider.repo";

describe("model listing with a base URL that has a path", () => {
  beforeEach(() => {
    tauriFetch.mockReset();
    tauriFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], models: [] }),
    });
  });

  const requestedUrl = () => tauriFetch.mock.calls[0]?.[0];

  it.each([
    ["https://openrouter.ai/api/v1", undefined],
    ["https://openrouter.ai/api/v1/", true],
    ["https://openrouter.ai/api", undefined],
  ])("keeps the path of %s", async (baseUrl, includeV1Path) => {
    await new OpenAICompatibleModelProviderRepo().getGenerativeTextModels({
      baseUrl,
      includeV1Path,
    });

    expect(requestedUrl()).toBe("https://openrouter.ai/api/v1/models");
  });

  it("does not add /v1 when the key has it turned off", async () => {
    await new OpenAICompatibleModelProviderRepo().getTranscriptionModels({
      baseUrl: "https://example.com/openai",
      includeV1Path: false,
    });

    expect(requestedUrl()).toBe("https://example.com/openai/models");
  });

  it("keeps the path of a Speaches base URL", async () => {
    await new SpeachesModelProviderRepo().getTranscriptionModels({
      baseUrl: "https://example.com/speaches/",
    });

    expect(requestedUrl()).toBe("https://example.com/speaches/v1/models");
  });

  it("keeps the path of an Ollama base URL", async () => {
    await new OllamaModelProviderRepo().getGenerativeTextModels({
      baseUrl: "https://example.com/ollama",
    });

    expect(requestedUrl()).toBe("https://example.com/ollama/api/tags");
  });
});
