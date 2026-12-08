import { beforeEach, describe, expect, it, vi } from "vitest";

const tauriFetch = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: tauriFetch }));

import { OllamaRepo, OpenAICompatibleRepo } from "./ollama.repo";

describe("post-processing model picker with a base URL that has a path", () => {
  beforeEach(() => {
    tauriFetch.mockReset();
    tauriFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], models: [] }),
    });
  });

  const requestedUrls = () => tauriFetch.mock.calls.map((call) => call[0]);

  it.each([
    ["https://openrouter.ai/api/v1", undefined],
    ["https://openrouter.ai/api/v1/", true],
    ["https://openrouter.ai/api", undefined],
  ])("keeps the path of %s", async (baseUrl, includeV1Path) => {
    const repo = new OpenAICompatibleRepo(baseUrl, undefined, includeV1Path);
    await repo.checkAvailability();
    await repo.getAvailableModels();

    expect(requestedUrls()).toEqual([
      "https://openrouter.ai/api/v1/models",
      "https://openrouter.ai/api/v1/models",
    ]);
  });

  it("does not add /v1 when the key has it turned off", async () => {
    const repo = new OpenAICompatibleRepo(
      "https://example.com/openai",
      undefined,
      false,
    );
    await repo.checkAvailability();
    await repo.getAvailableModels();

    expect(requestedUrls()).toEqual([
      "https://example.com/openai/models",
      "https://example.com/openai/models",
    ]);
  });

  it("keeps the path of an Ollama base URL", async () => {
    await new OllamaRepo("https://example.com/ollama/").getAvailableModels();

    expect(requestedUrls()).toEqual(["https://example.com/ollama/api/tags"]);
  });
});
