import { describe, expect, it, vi } from "vitest";

import { claudeTestIntegration } from "../src/claude.utils";

const create = vi.hoisted(() => vi.fn());

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create };
  },
}));

describe("claudeTestIntegration", () => {
  it("tests the key with a model that has not been retired", async () => {
    create.mockImplementation(async ({ model }: { model: string }) => {
      if (model === "claude-3-haiku-20240307") {
        throw new Error(`404 not_found_error: model: ${model}`);
      }
      return { content: [{ type: "text", text: "Hello." }] };
    });

    await expect(claudeTestIntegration({ apiKey: "key" })).resolves.toBe(true);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 32,
      }),
    );
  });
});
