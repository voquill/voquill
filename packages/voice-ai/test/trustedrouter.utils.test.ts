import { describe, expect, it, vi } from "vitest";

import { trustedrouterTestIntegration } from "../src/trustedrouter.utils";

describe("trustedrouterTestIntegration", () => {
  it("checks the key against /key, not the public model list", async () => {
    const customFetch = vi.fn(async () => new Response("{}", { status: 200 }));

    await expect(
      trustedrouterTestIntegration({ apiKey: " key ", customFetch }),
    ).resolves.toBe(true);
    expect(customFetch).toHaveBeenCalledWith(
      "https://api.trustedrouter.com/v1/key",
      { headers: { Authorization: "Bearer key" } },
    );
  });

  it("rejects an invalid key", async () => {
    const customFetch = vi.fn(async () => new Response("{}", { status: 401 }));

    await expect(
      trustedrouterTestIntegration({ apiKey: "bad", customFetch }),
    ).rejects.toThrow("TrustedRouter API error: 401");
  });
});
