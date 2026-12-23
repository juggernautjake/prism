import type {
  CompletionRequest,
  CompletionResponse,
  Provider,
} from "../types";
import { postJson } from "../util/http";

export interface GeminiConfig {
  apiKey: string;
  defaultModel?: string;
  maxTokens?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

/** The Gemini generateContent request body we build. */
interface GeminiBody {
  contents: { role: "user" | "model"; parts: { text: string }[] }[];
  systemInstruction?: { parts: { text: string }[] };
  generationConfig?: { maxOutputTokens?: number; temperature?: number };
}

/** The slice of the Gemini response we read. */
interface GeminiResult {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  modelVersion?: string;
}

const DEFAULT_MODEL = "gemini-2.0-flash";

/**
 * Adapter for Google's Gemini API (AI Studio / Generative Language).
 *
 * Gemini differs from the others in two ways we normalize here:
 *   - the assistant role is called `model`, not `assistant`;
 *   - text lives under `candidates[].content.parts[].text`.
 * The API key goes in the `x-goog-api-key` header (not the URL) so it stays out
 * of logs and request lines.
 */
export function gemini(config: GeminiConfig): Provider {
  const baseUrl = (
    config.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta"
  ).replace(/\/$/, "");

  return {
    name: "gemini",
    async complete(req: CompletionRequest): Promise<CompletionResponse> {
      const system = req.messages
        .filter((m) => m.role === "system")
        .map((m) => m.content)
        .join("\n\n");

      const contents = req.messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role === "assistant" ? ("model" as const) : ("user" as const),
          parts: [{ text: m.content }],
        }));

      const model = req.model ?? config.defaultModel ?? DEFAULT_MODEL;

      const body: GeminiBody = { contents };
      if (system) body.systemInstruction = { parts: [{ text: system }] };

      const gen: { maxOutputTokens?: number; temperature?: number } = {};
      const maxTokens = req.maxTokens ?? config.maxTokens;
      if (maxTokens !== undefined) gen.maxOutputTokens = maxTokens;
      if (req.temperature !== undefined) gen.temperature = req.temperature;
      if (Object.keys(gen).length > 0) body.generationConfig = gen;

      const data = await postJson<GeminiResult>({
        url: `${baseUrl}/models/${model}:generateContent`,
        provider: "gemini",
        headers: { "x-goog-api-key": config.apiKey },
        body,
        signal: req.signal,
        fetchImpl: config.fetchImpl,
      });

      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("");

      return {
        text,
        provider: "gemini",
        model: data.modelVersion ?? model,
        usage: {
          inputTokens: data.usageMetadata?.promptTokenCount,
          outputTokens: data.usageMetadata?.candidatesTokenCount,
        },
        raw: data,
      };
    },
  };
}
