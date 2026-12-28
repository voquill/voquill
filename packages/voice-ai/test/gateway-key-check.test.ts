import { describe, expect, it, vi } from "vitest";
import { atlascloudTestIntegration } from "../src/atlascloud.utils";
import { cheaperinferenceTestIntegration } from "../src/cheaperinference.utils";
import { openllmTestIntegration } from "../src/openllm.utils";

describe.each([
  ["Atlas Cloud", atlascloudTestIntegration],
  ["Cheaper Inference", cheaperinferenceTestIntegration],
  ["OpenLLM", openllmTestIntegration],
] as const)("%s key check", (name, check) => {
  it("rejects a 200 error without echoing the response", async () => {
    const customFetch = async () =>
      Response.json({ error: { message: "bad key: secret" }, data: [] });

    await expect(check({ apiKey: "secret", customFetch })).rejects.toThrow(
      new Error(`${name} API error: model list request failed`),
    );
  });

  it("rejects a 200 sign-in page", async () => {
    const customFetch = async () => new Response("<html>Sign in</html>");
    await expect(check({ apiKey: "key", customFetch })).rejects.toThrow(
      "Invalid model list",
    );
  });

  it("accepts an empty model list", async () => {
    const customFetch = async () => Response.json({ data: [] });
    await expect(check({ apiKey: "key", customFetch })).resolves.toBe(true);
  });

  it("does not send a blank key", async () => {
    const customFetch = vi.fn(async () => Response.json({ data: [] }));
    await expect(check({ apiKey: " ", customFetch })).rejects.toThrow(
      "API key",
    );
    expect(customFetch).not.toHaveBeenCalled();
  });
});
