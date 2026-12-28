import { createGatewayKeyCheck } from "./gateway-key-check";

export const XINDU_BASE_URL = "https://xindu.xyz/v1";
export const XINDU_MODELS = [
  "gpt-6.3-astra",
  "claude-opus-5-6",
  "gemini-4-argon",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gemini-4-hydrogen",
] as const;
export const XINDU_DEFAULT_MODEL = XINDU_MODELS[0];

export const xinduTestIntegration = createGatewayKeyCheck(
  "Xindu",
  XINDU_BASE_URL,
);
