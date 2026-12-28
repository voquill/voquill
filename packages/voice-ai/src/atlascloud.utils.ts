import {
  createGatewayKeyCheck,
  type GatewayKeyCheckArgs,
} from "./gateway-key-check";

export const ATLAS_CLOUD_BASE_URL = "https://api.atlascloud.ai/v1";

export const ATLAS_CLOUD_MODELS = [
  "deepseek-ai/deepseek-v4-flash",
  "moonshotai/kimi-k3",
  "zai-org/glm-5.2",
  "qwen/qwen3.5-397b-a17b",
] as const;
export type AtlasCloudModel = (typeof ATLAS_CLOUD_MODELS)[number];

export const ATLAS_CLOUD_DEFAULT_MODEL: AtlasCloudModel =
  "deepseek-ai/deepseek-v4-flash";

export type AtlasCloudTestIntegrationArgs = GatewayKeyCheckArgs;

export const atlascloudTestIntegration = createGatewayKeyCheck(
  "Atlas Cloud",
  ATLAS_CLOUD_BASE_URL,
);
