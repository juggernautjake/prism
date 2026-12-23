import type {
  CompletionRequest,
  CompletionResponse,
  Provider,
} from "../types";
import { postJson } from "../util/http";

export interface AnthropicConfig {
  apiKey: string;
  /** Default model if a request doesn't name one. */
  defaultModel?: string;
  /** Default token cap (Anthropic requires max_tokens). */
  maxTokens?: number;
  baseUrl?: string;
  apiVersion?: string;
  fetchImpl?: typeof fetch;
}

/** Shape of the Anthropic Messages API request body we build. */
interface AnthropicBody {
  model: string;
  max_tokens: number;
  system?: string;
  temperature?: number;
  messages: { role: "user" | "assistant"; content: string }[];
}

/** The slice of the Anthropic response we read. */
interface AnthropicResult {
  content: { type: string; text?: string }[];
  model: string;
  usage?: { input_tokens: number; output_tokens: number };
}

const DEFAULT_MODEL = "claude-sonnet-4-5";
const DEFAULT_MAX_TOKENS = 1024;

/**
 * Adapter for Anthropic's Messages API.
 *
 * Anthropic keeps the system prompt in its own top-level `system` field rather
 * than as a message, so we lift any `system` turns out of `messages` and join
 * them there.
 */
export function anthropic(config: AnthropicConfig): Provider {
  const baseUrl = (config.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "");
  const apiVersion = config.apiVersion ?? "2023-06-01";

  return {
    name: "anthropic",
    async complete(req: CompletionRequest): Promise<CompletionResponse> {
      const system = req.messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n\n");

      const turns = req.messages
        .filter((m) => m.role !== "system")
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

      const model = req.model ?? config.defaultModel ?? DEFAULT_MODEL;

      const body: AnthropicBody = {
        model,
        max_tokens: req.maxTokens ?? config.maxTokens ?? DEFAULT_MAX_TOKENS,
        messages: turns,
      };
      if (system) body.system = system;
      if (req.temperature !== undefined) body.temperature = req.temperature;

      const data = await postJson<AnthropicResult>({
        url: `${baseUrl}/v1/messages`,
        provider: "anthropic",
        headers: {
          "x-api-key": config.apiKey,
          "anthropic-version": apiVersion,
        },
        body,
        signal: req.signal,
        fetchImpl: config.fetchImpl,
      });

      const text = data.content
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("");

      return {
        text,
        provider: "anthropic",
        model: data.model ?? model,
        usage: {
          inputTokens: data.usage?.input_tokens,
          outputTokens: data.usage?.output_tokens,
        },
        raw: data,
      };
    },
  };
}
