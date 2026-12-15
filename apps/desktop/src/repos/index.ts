import type { CloudModel } from "@voquill/functions";
import type { ApiKeyProvider } from "@voquill/types";
import { Nullable } from "@voquill/types";
import { getRec } from "@voquill/utilities";
import { getAppState } from "../store";
import type { CalendarProvider } from "../types/calendar.types";
import { getIsEnterpriseEnabled } from "../utils/enterprise.utils";
import { getLogger } from "../utils/log.utils";
import { OLLAMA_DEFAULT_URL } from "../utils/ollama.utils";
import { buildOpenAICompatibleUrl } from "../utils/openai-compatible.utils";
import {
  GenerativePrefs,
  getAgentModePrefs,
  getGenerativePrefs,
  getTranscriptionPrefs,
  type TranscriptionPrefs,
} from "../utils/user.utils";
import { BaseApiKeyRepo, LocalApiKeyRepo } from "./api-key.repo";
import { BaseAppTargetRepo, LocalAppTargetRepo } from "./app-target.repo";
import { BaseAuthRepo, CloudAuthRepo, EnterpriseAuthRepo } from "./auth.repo";
import {
  BaseCalendarAccountRepo,
  LocalCalendarAccountRepo,
} from "./calendar-account.repo";
import { BaseCalendarRepo, GoogleCalendarRepo } from "./calendar.repo";
import {
  BaseConfigRepo,
  CloudConfigRepo,
  EnterpriseConfigRepo,
} from "./config.repo";
import { EnterpriseRepo } from "./enterprise.repo";
import { BaseFileRepo, LocalFileRepo } from "./file.repo";
import {
  AzureOpenAIGenerateTextRepo,
  BaseGenerateTextRepo,
  CerebrasGenerateTextRepo,
  CheaperInferenceGenerateTextRepo,
  AtlasCloudGenerateTextRepo,
  ClaudeGenerateTextRepo,
  CloudGenerateTextRepo,
  DeepseekGenerateTextRepo,
  EnterpriseGenerateTextRepo,
  GeminiGenerateTextRepo,
  GroqGenerateTextRepo,
  OllamaGenerateTextRepo,
  OpenAICompatibleGenerateTextRepo,
  OpenAIGenerateTextRepo,
  OpenLLMGenerateTextRepo,
  OpenRouterGenerateTextRepo,
} from "./generate-text.repo";
import { BaseHotkeyRepo, LocalHotkeyRepo } from "./hotkey.repo";
import {
  BaseMemberRepo,
  CloudMemberRepo,
  EnterpriseMemberRepo,
} from "./member.repo";
import {
  AldeaModelProviderRepo,
  AssemblyAIModelProviderRepo,
  AzureModelProviderRepo,
  BaseModelProviderRepo,
  CerebrasModelProviderRepo,
  CheaperInferenceModelProviderRepo,
  AtlasCloudModelProviderRepo,
  ClaudeModelProviderRepo,
  DeepgramModelProviderRepo,
  DeepSeekModelProviderRepo,
  ElevenLabsModelProviderRepo,
  GeminiModelProviderRepo,
  GroqModelProviderRepo,
  OllamaModelProviderRepo,
  OpenAICompatibleModelProviderRepo,
  OpenAIModelProviderRepo,
  OpenLLMModelProviderRepo,
  OpenRouterModelProviderRepo,
  SpeachesModelProviderRepo,
  XaiModelProviderRepo,
} from "./model-provider.repo";
import { CloudNoteRepo } from "./cloud-note.repo";
import { MeetingAudioRepo } from "./meeting-audio.repo";
import { BaseNoteRepo, LocalNoteRepo } from "./note.repo";
import {
  BasePairedRemoteDeviceRepo,
  LocalPairedRemoteDeviceRepo,
} from "./paired-remote-device.repo";
import {
  BaseUserPreferencesRepo,
  LocalUserPreferencesRepo,
} from "./preferences.repo";
import {
  BaseRemoteReceiverRepo,
  LocalRemoteReceiverRepo,
} from "./remote-receiver.repo";
import { BaseStorageRepo, LocalStorageRepo } from "./storage.repo";
import { BaseStripeRepo, CloudStripeRepo } from "./stripe.repo";
import { BaseTenantRepo, CloudTenantRepo } from "./tenant.repo";
import {
  BaseTermRepo,
  CloudTermRepo,
  EnterpriseTermRepo,
  LocalTermRepo,
} from "./term.repo";
import {
  BaseToneRepo,
  CloudToneRepo,
  EnterpriseToneRepo,
  LocalToneRepo,
} from "./tone.repo";
import { ToolRepo } from "./tool.repo";
import {
  AldeaTranscribeAudioRepo,
  AssemblyAITranscribeAudioRepo,
  AzureTranscribeAudioRepo,
  BaseTranscribeAudioRepo,
  DeepgramTranscribeAudioRepo,
  ElevenLabsTranscribeAudioRepo,
  EnterpriseTranscribeAudioRepo,
  GeminiTranscribeAudioRepo,
  GroqTranscribeAudioRepo,
  LocalTranscribeAudioRepo,
  NewServerTranscribeAudioRepo,
  OpenAICompatibleTranscribeAudioRepo,
  OpenAITranscribeAudioRepo,
  OpenRouterTranscribeAudioRepo,
  SpeachesTranscribeAudioRepo,
  UnsupportedTranscribeAudioRepo,
  XaiTranscribeAudioRepo,
} from "./transcribe-audio.repo";
import {
  BaseTranscriptionRepo,
  LocalTranscriptionRepo,
} from "./transcription.repo";
import {
  BaseUserRepo,
  CloudUserRepo,
  EnterpriseUserRepo,
  LocalUserRepo,
} from "./user.repo";
export { BaseModelProviderRepo } from "./model-provider.repo";

const isEnterprise = () => getIsEnterpriseEnabled();
const isLoggedIn = () => !!getAppState().auth;

export const getMemberRepo = (): BaseMemberRepo => {
  return isEnterprise() ? new EnterpriseMemberRepo() : new CloudMemberRepo();
};

export const getStripeRepo = (): Nullable<BaseStripeRepo> => {
  return isEnterprise() ? null : new CloudStripeRepo();
};

export const getTenantRepo = (): Nullable<BaseTenantRepo> => {
  return isEnterprise() ? null : new CloudTenantRepo();
};

export const getConfigRepo = (): BaseConfigRepo => {
  return isEnterprise() ? new EnterpriseConfigRepo() : new CloudConfigRepo();
};

export const getEnterpriseRepo = (): Nullable<EnterpriseRepo> => {
  return isEnterprise() ? new EnterpriseRepo() : null;
};

export const getAuthRepo = (): BaseAuthRepo => {
  return isEnterprise() ? new EnterpriseAuthRepo() : new CloudAuthRepo();
};

export const getUserRepo = (): BaseUserRepo => {
  if (isEnterprise()) {
    return new EnterpriseUserRepo();
  }

  return isLoggedIn() ? new CloudUserRepo() : new LocalUserRepo();
};

export const getUserPreferencesRepo = (): BaseUserPreferencesRepo => {
  return new LocalUserPreferencesRepo();
};

export const getPairedRemoteDeviceRepo = (): BasePairedRemoteDeviceRepo => {
  return new LocalPairedRemoteDeviceRepo();
};

export const getRemoteReceiverRepo = (): BaseRemoteReceiverRepo => {
  return new LocalRemoteReceiverRepo();
};

export const getTranscriptionRepo = (): BaseTranscriptionRepo => {
  return new LocalTranscriptionRepo();
};

export const getNoteRepo = (): BaseNoteRepo => {
  return new LocalNoteRepo();
};

export const getCloudNoteRepo = (): CloudNoteRepo => {
  return new CloudNoteRepo();
};

export const getMeetingAudioRepo = (): MeetingAudioRepo => {
  return new MeetingAudioRepo();
};

export const getAppTargetRepo = (): BaseAppTargetRepo => {
  return new LocalAppTargetRepo();
};

export const getFileRepo = (): BaseFileRepo => {
  return new LocalFileRepo();
};

export const getTermRepo = (): BaseTermRepo => {
  if (isEnterprise()) {
    return new EnterpriseTermRepo();
  }
  return isLoggedIn() ? new CloudTermRepo() : new LocalTermRepo();
};

export const getHotkeyRepo = (): BaseHotkeyRepo => {
  return new LocalHotkeyRepo();
};

export const getApiKeyRepo = (): BaseApiKeyRepo => {
  return new LocalApiKeyRepo();
};

export const getCalendarAccountRepo = (): BaseCalendarAccountRepo => {
  return new LocalCalendarAccountRepo();
};

export const getCalendarRepo = (
  provider: CalendarProvider,
): BaseCalendarRepo => {
  switch (provider) {
    case "google":
      return new GoogleCalendarRepo();
  }
};

export const getToneRepo = (): BaseToneRepo => {
  if (isEnterprise()) {
    return new EnterpriseToneRepo();
  }
  return isLoggedIn() ? new CloudToneRepo() : new LocalToneRepo();
};

export const getStorageRepo = (): BaseStorageRepo => {
  return new LocalStorageRepo();
};

export const getToolRepo = (): ToolRepo => {
  return new ToolRepo();
};

export type GenerateTextRepoOutput = {
  repo: Nullable<BaseGenerateTextRepo>;
  apiKeyId: Nullable<string>;
  warnings: string[];
};

const getGenTextRepoInternal = ({
  prefs,
  cloudModel,
}: {
  prefs: GenerativePrefs;
  cloudModel: CloudModel;
}): GenerateTextRepoOutput => {
  const state = getAppState();

  if (prefs.mode === "cloud") {
    getLogger().verbose("Using cloud generate text repo with model");
    let repo: BaseGenerateTextRepo;
    if (getIsEnterpriseEnabled()) {
      repo = new EnterpriseGenerateTextRepo(cloudModel);
    } else {
      repo = new CloudGenerateTextRepo(cloudModel);
    }
    return {
      repo,
      apiKeyId: null,
      warnings: prefs.warnings,
    };
  } else if (prefs.mode === "api") {
    let repo: BaseGenerateTextRepo | null = null;

    if (prefs.provider === "ollama") {
      // Get Ollama-specific config from the API key
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const baseUrl = apiKeyRecord?.baseUrl || OLLAMA_DEFAULT_URL;
      const model = prefs.postProcessingModel;
      const ollamaApiKey = apiKeyRecord?.keyFull || undefined;
      getLogger().verbose(
        `Configuring Ollama repo with baseUrl=${baseUrl} and model=${model}`,
      );
      if (model) {
        repo = new OllamaGenerateTextRepo(`${baseUrl}/v1`, model, ollamaApiKey);
      } else {
        prefs.warnings.push("No model configured for Ollama post-processing.");
      }
    } else if (prefs.provider === "openai-compatible") {
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const baseUrl = apiKeyRecord?.baseUrl;
      const model = prefs.postProcessingModel;
      const providerApiKey = apiKeyRecord?.keyFull || undefined;
      const includeV1Path = apiKeyRecord?.includeV1Path;
      const fullUrl = buildOpenAICompatibleUrl(baseUrl, includeV1Path);
      getLogger().verbose(
        `Configuring OpenAI Compatible repo with baseUrl=${fullUrl} and model=${model}`,
      );
      if (model) {
        repo = new OpenAICompatibleGenerateTextRepo(
          fullUrl,
          model,
          providerApiKey,
        );
      } else {
        prefs.warnings.push(
          "No model configured for OpenAI Compatible post-processing.",
        );
      }
    } else if (prefs.provider === "openrouter") {
      // Get OpenRouter-specific config from the API key
      const apiKey = getRec(state.apiKeyById, prefs.apiKeyId);
      const config = apiKey?.openRouterConfig;
      const providerRouting = config?.providerRouting ?? undefined;
      getLogger().verbose(
        `Configuring OpenRouter repo with providerRouting=${providerRouting}`,
      );
      repo = new OpenRouterGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
        providerRouting,
      );
    } else if (prefs.provider === "openai") {
      getLogger().verbose("Configuring OpenAI repo for generate text");
      repo = new OpenAIGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "azure") {
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const endpoint = apiKeyRecord?.baseUrl || "";
      const deploymentName = prefs.postProcessingModel || "gpt-4o-mini";
      if (!endpoint) {
        prefs.warnings.push("No endpoint configured for Azure OpenAI.");
      }
      getLogger().verbose(
        `Configuring Azure OpenAI repo with endpoint=${endpoint} and deployment=${deploymentName}`,
      );
      repo = new AzureOpenAIGenerateTextRepo(
        prefs.apiKeyValue,
        endpoint,
        deploymentName,
      );
    } else if (prefs.provider === "deepseek") {
      getLogger().verbose("Configuring Deepseek repo for generate text");
      repo = new DeepseekGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "gemini") {
      getLogger().verbose("Configuring Gemini repo for generate text");
      repo = new GeminiGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "claude") {
      getLogger().verbose("Configuring Claude repo for generate text");
      repo = new ClaudeGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "cerebras") {
      getLogger().verbose("Configuring Cerebras repo for generate text");
      repo = new CerebrasGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "cheaperinference") {
      getLogger().verbose(
        "Configuring Cheaper Inference repo for generate text",
      );
      repo = new CheaperInferenceGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "openllm") {
      getLogger().verbose("Configuring OpenLLM repo for generate text");
      repo = new OpenLLMGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else if (prefs.provider === "atlascloud") {
      getLogger().verbose("Configuring Atlas Cloud repo for generate text");
      repo = new AtlasCloudGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    } else {
      getLogger().verbose("Configuring Groq repo for generate text");
      repo = new GroqGenerateTextRepo(
        prefs.apiKeyValue,
        prefs.postProcessingModel,
      );
    }

    return {
      repo,
      apiKeyId: prefs.apiKeyId,
      warnings: prefs.warnings,
    };
  }

  return { repo: null, apiKeyId: null, warnings: prefs.warnings };
};

export const getGenerateTextRepo = (): GenerateTextRepoOutput => {
  const state = getAppState();
  const prefs = getGenerativePrefs(state);
  return getGenTextRepoInternal({
    prefs,
    cloudModel: "medium",
  });
};

export const getAgentRepo = (): GenerateTextRepoOutput => {
  const state = getAppState();
  const prefs = getAgentModePrefs(state);
  if (prefs.mode === "openclaw") {
    throw new Error("OpenClaw provides its own LLM processor");
  }

  return getGenTextRepoInternal({
    prefs,
    cloudModel: "large",
  });
};

export type TranscribeAudioRepoOutput = {
  repo: BaseTranscribeAudioRepo;
  apiKeyId: Nullable<string>;
  warnings: string[];
};

export const getTranscribeAudioRepo = (
  prefs: TranscriptionPrefs = getTranscriptionPrefs(getAppState()),
): TranscribeAudioRepoOutput => {
  // Prefs captured for a dictation are reused per attempt; never mutate them.
  const warnings = [...prefs.warnings];
  if (prefs.mode === "cloud") {
    let repo: BaseTranscribeAudioRepo;
    if (getIsEnterpriseEnabled()) {
      repo = new EnterpriseTranscribeAudioRepo();
    } else {
      repo = new NewServerTranscribeAudioRepo();
    }
    return {
      repo,
      apiKeyId: null,
      warnings,
    };
  } else if (prefs.mode === "api") {
    let repo: BaseTranscribeAudioRepo;

    if (prefs.provider === "openai") {
      repo = new OpenAITranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
      );
    } else if (prefs.provider === "openrouter") {
      const state = getAppState();
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const providerRouting =
        apiKeyRecord?.openRouterConfig?.providerRouting ?? undefined;
      repo = new OpenRouterTranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
        providerRouting,
      );
    } else if (prefs.provider === "aldea") {
      repo = new AldeaTranscribeAudioRepo(prefs.apiKeyValue);
    } else if (prefs.provider === "azure") {
      const state = getAppState();
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const region = apiKeyRecord?.azureRegion || "eastus";
      repo = new AzureTranscribeAudioRepo(prefs.apiKeyValue, region);
    } else if (prefs.provider === "gemini") {
      repo = new GeminiTranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
      );
    } else if (prefs.provider === "openai-compatible") {
      const state = getAppState();
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const baseUrl = apiKeyRecord?.baseUrl;
      const model = prefs.transcriptionModel || "whisper-1";
      const providerApiKey = apiKeyRecord?.keyFull || undefined;
      const includeV1Path = apiKeyRecord?.includeV1Path;
      const fullUrl = buildOpenAICompatibleUrl(baseUrl, includeV1Path);
      repo = new OpenAICompatibleTranscribeAudioRepo(
        fullUrl,
        model,
        providerApiKey,
      );
    } else if (prefs.provider === "speaches") {
      const state = getAppState();
      const apiKeyRecord = getRec(state.apiKeyById, prefs.apiKeyId);
      const baseUrl = apiKeyRecord?.baseUrl || "http://localhost:8000";
      const model =
        prefs.transcriptionModel || "Systran/faster-whisper-large-v3";
      if (!model) {
        warnings.push("No model configured for Speaches transcription.");
      }
      repo = new SpeachesTranscribeAudioRepo(
        baseUrl,
        model || "Systran/faster-whisper-large-v3",
      );
    } else if (prefs.provider === "elevenlabs") {
      repo = new ElevenLabsTranscribeAudioRepo(prefs.apiKeyValue);
    } else if (prefs.provider === "assemblyai") {
      repo = new AssemblyAITranscribeAudioRepo(prefs.apiKeyValue);
    } else if (prefs.provider === "deepgram") {
      repo = new DeepgramTranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
      );
    } else if (prefs.provider === "xai") {
      repo = new XaiTranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
      );
    } else if (prefs.provider === "groq") {
      repo = new GroqTranscribeAudioRepo(
        prefs.apiKeyValue,
        prefs.transcriptionModel,
      );
    } else {
      // Never fall back to another provider with the user's audio.
      repo = new UnsupportedTranscribeAudioRepo(prefs.provider);
      warnings.push(
        `${prefs.provider} does not support transcription; choose a transcription provider.`,
      );
    }

    return {
      repo,
      apiKeyId: prefs.apiKeyId,
      warnings,
    };
  }

  return {
    repo: new LocalTranscribeAudioRepo(),
    apiKeyId: null,
    warnings,
  };
};

export const getModelProviderRepo = (
  provider: ApiKeyProvider,
): BaseModelProviderRepo => {
  switch (provider) {
    case "groq":
      return new GroqModelProviderRepo();
    case "openai":
      return new OpenAIModelProviderRepo();
    case "claude":
      return new ClaudeModelProviderRepo();
    case "cerebras":
      return new CerebrasModelProviderRepo();
    case "cheaperinference":
      return new CheaperInferenceModelProviderRepo();
    case "openllm":
      return new OpenLLMModelProviderRepo();
    case "atlascloud":
      return new AtlasCloudModelProviderRepo();
    case "deepseek":
      return new DeepSeekModelProviderRepo();
    case "gemini":
      return new GeminiModelProviderRepo();
    case "azure":
      return new AzureModelProviderRepo();
    case "ollama":
      return new OllamaModelProviderRepo();
    case "openai-compatible":
      return new OpenAICompatibleModelProviderRepo();
    case "speaches":
      return new SpeachesModelProviderRepo();
    case "openrouter":
      return new OpenRouterModelProviderRepo();
    case "aldea":
      return new AldeaModelProviderRepo();
    case "assemblyai":
      return new AssemblyAIModelProviderRepo();
    case "elevenlabs":
      return new ElevenLabsModelProviderRepo();
    case "deepgram":
      return new DeepgramModelProviderRepo();
    case "xai":
      return new XaiModelProviderRepo();
  }
};
