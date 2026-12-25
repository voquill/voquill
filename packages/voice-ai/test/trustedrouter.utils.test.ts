import { describe, expect, it, vi } from "vitest";

import {
  openaiGenerateTextResponse,
  openaiStreamChat,
} from "../src/openai.utils";
import {
  TRUSTEDROUTER_BASE_URL,
  TRUSTEDROUTER_HEADERS,
  trustedrouterTestIntegration,
} from "../src/trustedrouter.utils";

describe("trustedrouterTestIntegration", () => {
  it("checks the key against /key, not the public model list", async () => {
    const customFetch = vi.fn(async () => new Response("{}", { status: 200 }));

    await expect(
      trustedrouterTestIntegration({ apiKey: " key ", customFetch }),
    ).resolves.toBe(true);
    expect(customFetch).toHaveBeenCalledWith(
      "https://api.trustedrouter.com/v1/key",
      {
        headers: {
          "HTTP-Referer": "https://voquill.com",
          "X-Title": "Voquill",
          Authorization: "Bearer key",
        },
      },
    );
  });

  it("rejects an invalid key", async () => {
    const customFetch = vi.fn(async () => new Response("{}", { status: 401 }));

    await expect(
      trustedrouterTestIntegration({ apiKey: "bad", customFetch }),
    ).rejects.toThrow("TrustedRouter API error: 401");
  });
});

describe("TrustedRouter chat requests", () => {
  it("send the Voquill app title", async () => {
    const titles: (string | null)[] = [];
    const customFetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
      titles.push(new Headers(init?.headers).get("X-Title"));
      return JSON.parse(String(init?.body)).stream
        ? new Response("data: [DONE]\n\n", {
            headers: { "Content-Type": "text/event-stream" },
          })
        : Response.json({
            choices: [{ message: { role: "assistant", content: "ok" } }],
          });
    });
    const args = {
      apiKey: "key",
      baseUrl: TRUSTEDROUTER_BASE_URL,
      model: "deepseek/deepseek-v4-flash",
      customFetch,
      defaultHeaders: TRUSTEDROUTER_HEADERS,
    };

    await openaiGenerateTextResponse({ ...args, prompt: "hi" });
    for await (const _ of openaiStreamChat({
      ...args,
      input: { messages: [{ role: "user", content: "hi" }] },
    })) {
      // drain
    }

    expect(titles).toEqual(["Voquill", "Voquill"]);
  });
});
