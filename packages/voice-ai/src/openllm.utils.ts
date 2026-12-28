import {
  createGatewayKeyCheck,
  type GatewayKeyCheckArgs,
} from "./gateway-key-check";

export const OPENLLM_BASE_URL = "https://www.openllm.sh/v1";

export const OPENLLM_MODELS = ["lite", "plus", "ultra"] as const;
export type OpenLLMModel = (typeof OPENLLM_MODELS)[number];

export const OPENLLM_DEFAULT_MODEL: OpenLLMModel = "lite";

export type OpenLLMTestIntegrationArgs = GatewayKeyCheckArgs;

export const openllmTestIntegration = createGatewayKeyCheck(
  "OpenLLM",
  OPENLLM_BASE_URL,
);
