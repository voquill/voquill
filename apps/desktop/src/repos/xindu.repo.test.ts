import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { postProcessTranscript } from "../actions/transcribe.actions";
import { getProviderFormConfig } from "../components/settings/api-key-provider-config";
import { getAppState, setAppState } from "../store";
import { PROCESSED_TRANSCRIPTION_JSON_SCHEMA } from "../utils/prompt.utils";
import { getGenerateTextRepo, getModelProviderRepo } from ".";

vi.mock("@tauri-apps/plugin-http", () => ({ fetch: vi.fn() }));
vi.mock("@tauri-apps/plugin-log", () => ({ debug: vi.fn(), info: vi.fn() }));

const key = {
  provider: "xindu",
  name: "Test",
  id: "test",
  createdAt: "2026-01-01",
  keyFull: "test-key",
} as const;

const dictation = {
  rawTranscript: "um send the notes on friday",
  toneId: "default",
  dictationLanguage: "en",
};

const initialState = getAppState();
const request = vi.mocked(tauriFetch);

function selectKey(keyFull: string, postProcessingModel?: string) {
  setAppState({
    settings: {
      ...initialState.settings,
      aiPostProcessing: { mode: "api", selectedApiKeyId: key.id },
    },
    apiKeyById: { [key.id]: { ...key, keyFull, postProcessingModel } },
  });
}

afterEach(() => {
  setAppState(initialState);
  request.mockReset();
});

describe("Xindu post-processing", () => {
  it("tests the key and loads the key's own models via Tauri", async () => {
    request.mockImplementation(async () =>
      Response.json({ data: [{ id: "gemini-4-neon" }] }),
    );
    const config = getProviderFormConfig("xindu", "post-processing");
    expect(await config.testIntegration(key, "post-processing")).toBe(true);
    const provider = getModelProviderRepo("xindu");
    expect(
      await provider.getGenerativeTextModels({ apiKey: key.keyFull }),
    ).toEqual(["gemini-4-neon"]);
    expect(request).toHaveBeenCalledTimes(2);
    for (const [url, init] of request.mock.calls) {
      expect(url).toBe("https://xindu.xyz/v1/models");
      expect(init?.headers).toEqual({ Authorization: "Bearer test-key" });
    }
  });

  it.each(["", " "])(
    "skips cleanup and discovery with key %j",
    async (apiKey) => {
      selectKey(apiKey);
      const config = getProviderFormConfig("xindu", "post-processing");
      await expect(async () =>
        config.testIntegration({ ...key, keyFull: apiKey }, "post-processing"),
      ).rejects.toThrow("API key");
      const result = await postProcessTranscript(dictation);
      expect(result.transcript).toBe(dictation.rawTranscript);
      expect(result.metadata.postProcessMode).toBe("none");
      const provider = getModelProviderRepo("xindu");
      expect(await provider.getGenerativeTextModels({ apiKey })).toContain(
        "gpt-6.3-astra",
      );
      expect(request).not.toHaveBeenCalled();
    },
  );

  it("streams text from the same Chat Completions endpoint", async () => {
    selectKey(key.keyFull, "gemini-4-neon");
    const chunk = {
      choices: [{ delta: { content: "Hello" }, finish_reason: "stop" }],
    };
    request.mockResolvedValueOnce(
      new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, {
        headers: { "Content-Type": "text/event-stream" },
      }),
    );

    const events = [];
    for await (const event of getGenerateTextRepo().repo!.streamChat({
      messages: [{ role: "user", content: "hello" }],
    })) {
      events.push(event);
    }

    expect(events).toEqual([
      { type: "text-delta", text: "Hello" },
      expect.objectContaining({ type: "finish", finishReason: "stop" }),
    ]);
    const [url, init] = request.mock.calls[0];
    expect(url).toBe("https://xindu.xyz/v1/chat/completions");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      model: "gemini-4-neon",
      stream: true,
    });
  });

  it.each([undefined, "claude-opus-5-6"])(
    "cleans a dictation using the strict transcription schema with model %s",
    async (model) => {
      selectKey(key.keyFull, model);
      setAppState({
        toneById: {
          default: {
            id: "default",
            name: "Polished",
            promptTemplate: "Remove filler words.",
            isSystem: true,
            createdAt: 0,
            sortOrder: 0,
          },
        },
      });
      const content = JSON.stringify({ result: " Send the notes on Friday. " });
      request.mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content } }] }),
      );

      const result = await postProcessTranscript(dictation);

      expect(result.transcript).toBe("Send the notes on Friday.");
      expect(result.warnings).toEqual([]);
      expect(result.metadata.postProcessDevice).toBe("API • Xindu");
      expect(request).toHaveBeenCalledTimes(1);
      const [url, init] = request.mock.calls[0];
      expect(url).toBe("https://xindu.xyz/v1/chat/completions");
      expect(init?.method?.toUpperCase()).toBe("POST");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        "Bearer test-key",
      );
      expect(JSON.parse(String(init?.body))).toMatchObject({
        model: model ?? "gpt-6.3-astra",
        messages: [
          {
            role: "system",
            content: expect.stringContaining("Remove filler words."),
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: expect.stringContaining(dictation.rawTranscript),
              },
            ],
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "transcription_cleaning",
            strict: true,
            schema: PROCESSED_TRANSCRIPTION_JSON_SCHEMA,
          },
        },
      });
    },
  );
});
