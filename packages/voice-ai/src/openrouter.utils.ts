import OpenAI from "openai";
import { retry, countWords } from "@voquill/utilities";
import type {
  JsonResponse,
  LlmChatInput,
  LlmStreamEvent,
  OpenRouterModel,
  OpenRouterProvider,
  OpenRouterProviderRouting,
} from "@voquill/types";
import { openaiCompatibleStreamChat } from "./openai.utils";
import type { CustomFetch } from "./types";

export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
export const OPENROUTER_APP_NAME = "Voquill";
export const OPENROUTER_APP_URL = "https://voquill.com";

const OPENROUTER_ATTRIBUTION_HEADERS = {
  "HTTP-Referer": OPENROUTER_APP_URL,
  "X-Title": OPENROUTER_APP_NAME,
} as const;

export const OPENROUTER_DEFAULT_TRANSCRIPTION_MODEL =
  "openai/whisper-large-v3-turbo";

export const OPENROUTER_TRANSCRIPTION_MODELS = [
  "openai/whisper-large-v3-turbo",
  "openai/whisper-large-v3",
  "openai/whisper-1",
  "openai/gpt-4o-mini-transcribe",
  "openai/gpt-4o-transcribe",
  "deepgram/nova-3",
  "elevenlabs/scribe-v2",
] as const;

/**
 * Pre-set favorite models for quick access.
 * These are shown at the top of the model picker.
 */
export const OPENROUTER_FAVORITE_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
] as const;

/**
 * Default model for testing and fallback
 */
export const OPENROUTER_DEFAULT_MODEL = "openai/gpt-4o-mini";

/**
 * Create OpenAI client configured for OpenRouter
 */
const createClient = (apiKey: string, customFetch?: CustomFetch) => {
  return new OpenAI({
    apiKey: apiKey.trim(),
    baseURL: OPENROUTER_BASE_URL,
    dangerouslyAllowBrowser: true,
    fetch: customFetch,
    defaultHeaders: {
      ...OPENROUTER_ATTRIBUTION_HEADERS,
    },
  });
};

// ============================================================================
// Fetch Models
// ============================================================================

export type OpenRouterFetchModelsArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

export type OpenRouterFetchModelsOutput = {
  models: OpenRouterModel[];
};

/**
 * Fetch all available models from OpenRouter.
 */
export const openrouterFetchModels = async ({
  apiKey,
  customFetch,
}: OpenRouterFetchModelsArgs): Promise<OpenRouterFetchModelsOutput> => {
  const fetchFn = customFetch ?? globalThis.fetch;

  const response = await fetchFn(`${OPENROUTER_BASE_URL}/models`, {
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`,
      ...OPENROUTER_ATTRIBUTION_HEADERS,
    },
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch OpenRouter models: ${response.status} ${response.statusText}`,
    );
  }

  const data = (await response.json()) as { data: OpenRouterModel[] };
  return { models: data.data ?? [] };
};

// ============================================================================
// Fetch Providers
// ============================================================================

export type OpenRouterFetchProvidersArgs = {
  customFetch?: CustomFetch;
};

export type OpenRouterFetchProvidersOutput = {
  providers: OpenRouterProvider[];
};

/**
 * Fetch all available providers from OpenRouter.
 * No API key required for this endpoint.
 */
export const openrouterFetchProviders = async ({
  customFetch,
}: OpenRouterFetchProvidersArgs = {}): Promise<OpenRouterFetchProvidersOutput> => {
  const fetchFn = customFetch ?? globalThis.fetch;

  const response = await fetchFn(`${OPENROUTER_BASE_URL}/providers`, {
    headers: {
      ...OPENROUTER_ATTRIBUTION_HEADERS,
    },
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch OpenRouter providers: ${response.status} ${response.statusText}`,
    );
  }

  const data = (await response.json()) as { data: OpenRouterProvider[] };
  return { providers: data.data ?? [] };
};

// ============================================================================
// Generate Text
// ============================================================================

export type OpenRouterGenerateTextArgs = {
  apiKey: string;
  model?: string;
  system?: string;
  prompt: string;
  jsonResponse?: JsonResponse;
  providerRouting?: OpenRouterProviderRouting;
  customFetch?: CustomFetch;
};

export type OpenRouterGenerateTextOutput = {
  text: string;
  tokensUsed: number;
};

/**
 * Generate text using OpenRouter's chat completions API.
 * Uses the OpenAI SDK with custom baseURL since OpenRouter is OpenAI-compatible.
 */
export const openrouterGenerateTextResponse = async ({
  apiKey,
  model = OPENROUTER_DEFAULT_MODEL,
  system,
  prompt,
  jsonResponse,
  providerRouting,
  customFetch,
}: OpenRouterGenerateTextArgs): Promise<OpenRouterGenerateTextOutput> => {
  return retry({
    retries: 3,
    fn: async () => {
      const client = createClient(apiKey, customFetch);

      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];
      if (system) {
        messages.push({ role: "system", content: system });
      }
      messages.push({ role: "user", content: prompt });

      // Build the request with optional provider routing
      const requestParams: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming & {
        provider?: OpenRouterProviderRouting;
      } = {
        messages,
        model,
        temperature: 1,
        max_tokens: 1024,
        top_p: 1,
        response_format: jsonResponse
          ? {
              type: "json_schema",
              json_schema: {
                name: jsonResponse.name,
                description: jsonResponse.description,
                schema: jsonResponse.schema,
                strict: true,
              },
            }
          : undefined,
      };

      // Add provider routing if specified
      if (providerRouting) {
        requestParams.provider = providerRouting;
      }

      const response = await client.chat.completions.create(requestParams);

      console.log("openrouter llm usage:", response.usage);
      if (!response.choices || response.choices.length === 0) {
        throw new Error("No response from OpenRouter");
      }

      const result = response.choices[0].message.content;
      if (!result) {
        throw new Error("Content is empty");
      }

      return {
        text: result,
        tokensUsed: response.usage?.total_tokens ?? countWords(result),
      };
    },
  });
};

// ============================================================================
// Test Integration
// ============================================================================

export type OpenRouterTestIntegrationArgs = {
  apiKey: string;
  customFetch?: CustomFetch;
};

/**
 * Test if an OpenRouter API key is valid by making a simple chat completion.
 */
export const openrouterTestIntegration = async ({
  apiKey,
  customFetch,
}: OpenRouterTestIntegrationArgs): Promise<boolean> => {
  const client = createClient(apiKey, customFetch);

  const response = await client.chat.completions.create({
    messages: [
      {
        role: "user",
        content: 'Reply with the single word "Hello."',
      },
    ],
    model: OPENROUTER_DEFAULT_MODEL,
    temperature: 0,
    max_tokens: 32,
  });

  if (!response.choices || response.choices.length === 0) {
    throw new Error("No response from OpenRouter");
  }

  const content = response.choices[0]?.message?.content ?? "";
  return content.toLowerCase().includes("hello");
};

// ============================================================================
// Streaming Chat
// ============================================================================

export type OpenRouterStreamChatArgs = {
  apiKey: string;
  model: string;
  input: LlmChatInput;
  customFetch?: CustomFetch;
};

export async function* openrouterStreamChat({
  apiKey,
  model,
  input,
  customFetch,
}: OpenRouterStreamChatArgs): AsyncGenerator<LlmStreamEvent> {
  const client = createClient(apiKey, customFetch);
  yield* openaiCompatibleStreamChat(client, model, input);
}

// ============================================================================
// Audio Transcription (STT)
// ============================================================================

const arrayBufferToBase64 = (blob: ArrayBuffer | Buffer): string => {
  if (typeof Buffer !== "undefined") {
    return Buffer.isBuffer(blob)
      ? blob.toString("base64")
      : Buffer.from(blob).toString("base64");
  }
  const bytes = new Uint8Array(blob);
  const chunks: string[] = [];
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join(""));
};

export type OpenRouterFetchTranscriptionModelsArgs = {
  apiKey?: string;
  customFetch?: CustomFetch;
};

export type OpenRouterFetchTranscriptionModelsOutput = {
  models: string[];
};

export const openrouterFetchTranscriptionModels = async ({
  apiKey,
  customFetch,
}: OpenRouterFetchTranscriptionModelsArgs = {}): Promise<OpenRouterFetchTranscriptionModelsOutput> => {
  const fetchFn = customFetch ?? globalThis.fetch;
  const headers: Record<string, string> = {
    ...OPENROUTER_ATTRIBUTION_HEADERS,
  };
  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const response = await fetchFn(
    `${OPENROUTER_BASE_URL}/audio/transcriptions/models`,
    { headers },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to fetch OpenRouter transcription models: ${response.status} ${response.statusText}`,
    );
  }

  const payload = (await response.json()) as {
    data?: Array<{ id?: string }>;
  };
  const models = (payload.data ?? [])
    .map((m) => (m.id ?? "").trim())
    .filter(Boolean)
    .sort();
  return { models };
};

export type OpenRouterTranscriptionArgs = {
  apiKey: string;
  model?: string;
  blob: ArrayBuffer | Buffer;
  ext: string;
  prompt?: string;
  language?: string;
  providerRouting?: OpenRouterProviderRouting;
  customFetch?: CustomFetch;
};

export type OpenRouterTranscribeAudioOutput = {
  text: string;
  wordsUsed: number;
};

export const openrouterTranscribeAudio = async ({
  apiKey,
  model = OPENROUTER_DEFAULT_TRANSCRIPTION_MODEL,
  blob,
  ext,
  prompt,
  language,
  providerRouting,
  customFetch,
}: OpenRouterTranscriptionArgs): Promise<OpenRouterTranscribeAudioOutput> => {
  const fetchFn = customFetch ?? globalThis.fetch;

  return retry({
    retries: 3,
    fn: async () => {
      const body: Record<string, unknown> = {
        model,
        input_audio: {
          data: arrayBufferToBase64(blob),
          format: ext,
        },
      };

      if (prompt) {
        body.prompt = prompt;
      }
      if (language && language !== "auto") {
        body.language = language;
      }
      if (providerRouting) {
        body.provider = providerRouting;
      }

      const response = await fetchFn(
        `${OPENROUTER_BASE_URL}/audio/transcriptions`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey.trim()}`,
            "Content-Type": "application/json",
            ...OPENROUTER_ATTRIBUTION_HEADERS,
          },
          body: JSON.stringify(body),
        },
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => "Unknown error");
        throw new Error(
          `OpenRouter STT request failed with status ${response.status}: ${errorText}`,
        );
      }

      const data = (await response.json()) as { text?: string };
      const transcript = data?.text;

      if (!transcript) {
        throw new Error(
          "Transcription failed: No text in OpenRouter STT response",
        );
      }

      return { text: transcript, wordsUsed: countWords(transcript) };
    },
  });
};
