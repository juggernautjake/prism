import type {
  CompletionRequest,
  CompletionResponse,
  Provider,
} from "../types";
import { postJson } from "../util/http";

export interface AzureOpenAIConfig {
  apiKey: string;
  /** e.g. https://my-resource.openai.azure.com */
  endpoint: string;
  /** The Azure *deployment* name — this, not the model, picks what runs. */
  deployment: string;
  apiVersion?: string;
  maxTokens?: number;
  fetchImpl?: typeof fetch;
}

/** The Azure OpenAI chat/completions body we build. */
interface AzureBody {
  messages: { role: string; content: string }[];
  max_tokens?: number;
  temperature?: number;
}

/** The slice of the Azure response we read. */
interface AzureResult {
  choices?: { message?: { content?: string } }[];
  model?: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

const DEFAULT_API_VERSION = "2024-10-21";

/**
 * Adapter for Azure OpenAI.
 *
 * Azure is the odd one out: the model is chosen by the *deployment* in the URL
 * path, and auth is an `api-key` header. Its chat format already matches our
 * normalized roles, so system/user/assistant pass straight through.
 */
export function azureOpenAI(config: AzureOpenAIConfig): Provider {
  const endpoint = config.endpoint.replace(/\/$/, "");
  const apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;

  return {
    name: "azure",
    async complete(req: CompletionRequest): Promise<CompletionResponse> {
      const body: AzureBody = {
        messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      };
      const maxTokens = req.maxTokens ?? config.maxTokens;
      if (maxTokens !== undefined) body.max_tokens = maxTokens;
      if (req.temperature !== undefined) body.temperature = req.temperature;

      const data = await postJson<AzureResult>({
        url:
          `${endpoint}/openai/deployments/${config.deployment}` +
          `/chat/completions?api-version=${apiVersion}`,
        provider: "azure",
        headers: { "api-key": config.apiKey },
        body,
        signal: req.signal,
        fetchImpl: config.fetchImpl,
      });

      return {
        text: data.choices?.[0]?.message?.content ?? "",
        provider: "azure",
        model: data.model ?? req.model ?? config.deployment,
        usage: {
          inputTokens: data.usage?.prompt_tokens,
          outputTokens: data.usage?.completion_tokens,
        },
        raw: data,
      };
    },
  };
}
