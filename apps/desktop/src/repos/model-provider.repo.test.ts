import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRUSTEDROUTER_MODELS } from "@voquill/voice-ai";
import { TrustedRouterModelProviderRepo } from "./model-provider.repo";

const fetchMock = vi.hoisted(() => vi.fn());

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: fetchMock }));

describe("TrustedRouterModelProviderRepo", () => {
  beforeEach(() => fetchMock.mockReset());

  it("lists the text models from the live catalog", async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        data: [
          {
            id: "openai/gpt-6.2-sol",
            architecture: { output_modalities: ["text"] },
          },
          {
            id: "anthropic/claude-sonnet-5.5",
            architecture: { output_modalities: ["text"] },
          },
        ],
      }),
    );

    await expect(
      new TrustedRouterModelProviderRepo().getGenerativeTextModels({
        apiKey: "key",
      }),
    ).resolves.toEqual(["anthropic/claude-sonnet-5.5", "openai/gpt-6.2-sol"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.trustedrouter.com/v1/models?output_modalities=text",
      {
        headers: {
          "HTTP-Referer": "https://voquill.com",
          "X-Title": "Voquill",
          Authorization: "Bearer key",
        },
      },
    );
  });

  it("falls back to the built-in list when the catalog is unavailable", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 503 }));

    await expect(
      new TrustedRouterModelProviderRepo().getGenerativeTextModels({
        apiKey: "key",
      }),
    ).resolves.toEqual([...TRUSTEDROUTER_MODELS]);
  });
});
