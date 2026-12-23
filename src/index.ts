/**
 * prism-llm — one prism, many models.
 *
 * Public surface: the `Prism` router, the three provider adapters, and the
 * normalized types your app talks in.
 */

export { Prism, createPrism } from "./prism";
export type { PrismOptions, PrismRequest } from "./prism";

export { anthropic } from "./providers/anthropic";
export type { AnthropicConfig } from "./providers/anthropic";

export { gemini } from "./providers/gemini";
export type { GeminiConfig } from "./providers/gemini";

export { azureOpenAI } from "./providers/azureOpenAI";
export type { AzureOpenAIConfig } from "./providers/azureOpenAI";

export { ProviderHttpError } from "./util/http";

export type {
  Message,
  Role,
  ProviderName,
  CompletionRequest,
  CompletionResponse,
  Usage,
  Provider,
} from "./types";
