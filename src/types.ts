/**
 * The small set of types every provider in Prism speaks.
 *
 * The whole point of the library is that your app talks in *these* shapes, and
 * each provider adapter translates them to and from its own wire format. Swap a
 * provider and none of your calling code changes.
 */

/** Who said a message. Prism normalizes every provider onto these three roles. */
export type Role = "system" | "user" | "assistant";

/** One turn in a conversation. */
export interface Message {
  role: Role;
  content: string;
}

/** The providers Prism ships with. */
export type ProviderName = "anthropic" | "gemini" | "azure";

/** A provider-agnostic completion request. */
export interface CompletionRequest {
  /**
   * The conversation so far. A single leading `system` message is allowed;
   * adapters that have a dedicated system field (Anthropic, Gemini) lift it out,
   * and those that don't (Azure/OpenAI) pass it through as a system turn.
   */
  messages: Message[];
  /** Provider model / Azure deployment name. Falls back to the provider's configured default. */
  model?: string;
  /** Upper bound on tokens generated. */
  maxTokens?: number;
  /** 0 = deterministic, higher = more varied. Passed through when the provider supports it. */
  temperature?: number;
  /** Standard AbortSignal for cancellation and timeouts. */
  signal?: AbortSignal;
}

/** Token counts, when the provider reports them. */
export interface Usage {
  inputTokens?: number;
  outputTokens?: number;
}

/** A provider-agnostic completion response. */
export interface CompletionResponse {
  /** The assistant's text reply, already flattened from the provider's content blocks. */
  text: string;
  /** Which adapter produced this. */
  provider: ProviderName;
  /** The model the provider reported using (or the one requested, if it didn't say). */
  model: string;
  usage: Usage;
  /** Escape hatch: the raw, unmodified provider response. */
  raw: unknown;
}

/**
 * The one method every adapter implements. Give Prism a bag of these and it
 * routes requests to the right one by name.
 */
export interface Provider {
  readonly name: ProviderName;
  complete(req: CompletionRequest): Promise<CompletionResponse>;
}
