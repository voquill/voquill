import { fetch } from "@tauri-apps/plugin-http";
import { getOllamaHeaders } from "../utils/ollama.utils";
import { buildOpenAICompatibleUrl } from "../utils/openai-compatible.utils";
import { BaseRepo } from "./base.repo";

export abstract class BaseOllamaRepo extends BaseRepo {
  abstract checkAvailability(): Promise<boolean>;
  abstract getAvailableModels(): Promise<string[]>;
}

export class OllamaRepo extends BaseOllamaRepo {
  private ollamaUrl: string;
  private apiKey?: string;

  constructor(ollamaUrl: string, apiKey?: string) {
    super();
    this.ollamaUrl = ollamaUrl;
    this.apiKey = apiKey;
  }

  override async checkAvailability(): Promise<boolean> {
    try {
      const health = await fetch(`${this.ollamaUrl}`, {
        headers: getOllamaHeaders(this.apiKey),
      });
      return health.ok;
    } catch {
      return false;
    }
  }

  async getAvailableModels(): Promise<string[]> {
    const baseUrl = this.ollamaUrl.replace(/\/+$/, "");
    const response = await fetch(`${baseUrl}/api/tags`, {
      headers: getOllamaHeaders(this.apiKey),
    });
    if (!response.ok) {
      throw new Error(
        `Unable to fetch Ollama models (status ${response.status})`,
      );
    }

    const payload = (await response.json()) as {
      models?: Array<{ name?: string }>;
    };

    if (!payload.models) {
      return [];
    }

    return payload.models
      .map((model) => (model.name ?? "").trim())
      .filter((name): name is string => Boolean(name));
  }
}

export class OpenAICompatibleRepo extends BaseOllamaRepo {
  private baseUrl: string;
  private apiKey?: string;
  private includeV1Path?: boolean | null;

  constructor(
    baseUrl: string,
    apiKey?: string,
    includeV1Path?: boolean | null,
  ) {
    super();
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
    this.includeV1Path = includeV1Path;
  }

  private modelsUrl(): string {
    return `${buildOpenAICompatibleUrl(this.baseUrl, this.includeV1Path)}/models`;
  }

  override async checkAvailability(): Promise<boolean> {
    try {
      const health = await fetch(this.modelsUrl(), {
        headers: getOllamaHeaders(this.apiKey),
      });
      return health.ok;
    } catch {
      return false;
    }
  }

  async getAvailableModels(): Promise<string[]> {
    const response = await fetch(this.modelsUrl(), {
      headers: getOllamaHeaders(this.apiKey),
    });
    if (!response.ok) {
      throw new Error(`Unable to fetch models (status ${response.status})`);
    }

    const payload = (await response.json()) as {
      data?: Array<{ id?: string }>;
    };

    if (!payload.data) {
      return [];
    }

    return payload.data
      .map((model) => (model.id ?? "").trim())
      .filter((name): name is string => Boolean(name));
  }
}
