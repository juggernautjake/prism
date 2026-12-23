import type {
  CompletionRequest,
  CompletionResponse,
  Provider,
  ProviderName,
} from "./types";

export interface PrismOptions {
  /** The adapters this Prism can route to. At least one is required. */
  providers: Provider[];
  /** Which provider handles a request that doesn't name one. Defaults to the first. */
  default?: ProviderName;
}

/** A completion request that may name which provider should handle it. */
export interface PrismRequest extends CompletionRequest {
  provider?: ProviderName;
}

/**
 * Prism holds a set of provider adapters and routes requests to them.
 *
 * - `complete` / `ask` send to one provider (named, or the default).
 * - `compare` fans the same request out to several at once — handy for
 *   evaluating models side by side.
 */
export class Prism {
  private readonly registry = new Map<ProviderName, Provider>();
  private readonly defaultProvider: ProviderName;

  constructor(opts: PrismOptions) {
    if (opts.providers.length === 0) {
      throw new Error("Prism needs at least one provider.");
    }
    for (const p of opts.providers) this.registry.set(p.name, p);
    this.defaultProvider = opts.default ?? opts.providers[0]!.name;
  }

  /** The names of every registered provider. */
  get providers(): ProviderName[] {
    return [...this.registry.keys()];
  }

  /** Look up one adapter by name, or throw a clear error. */
  provider(name: ProviderName): Provider {
    const p = this.registry.get(name);
    if (!p) {
      throw new Error(
        `Provider "${name}" is not registered. Registered: ${this.providers.join(", ") || "(none)"}.`,
      );
    }
    return p;
  }

  /**
   * Send a completion to one provider — the one named on the request, or the
   * default. `async` so an unknown-provider error surfaces as a rejected
   * promise, not a synchronous throw: callers get one consistent failure mode.
   */
  async complete(req: PrismRequest): Promise<CompletionResponse> {
    const name = req.provider ?? this.defaultProvider;
    const { provider: _named, ...rest } = req;
    return this.provider(name).complete(rest);
  }

  /** Convenience for a single-turn prompt. */
  ask(
    prompt: string,
    opts: Omit<PrismRequest, "messages"> = {},
  ): Promise<CompletionResponse> {
    return this.complete({ ...opts, messages: [{ role: "user", content: prompt }] });
  }

  /**
   * Run the same request against several providers in parallel. Each provider's
   * failure is isolated, so one bad key doesn't sink the whole comparison.
   */
  async compare(
    req: CompletionRequest,
    names: ProviderName[] = this.providers,
  ): Promise<Record<string, CompletionResponse | { error: string }>> {
    const entries = await Promise.all(
      names.map(async (name) => {
        try {
          return [name, await this.provider(name).complete(req)] as const;
        } catch (e) {
          return [name, { error: e instanceof Error ? e.message : String(e) }] as const;
        }
      }),
    );
    return Object.fromEntries(entries);
  }
}

/** Functional sugar for `new Prism(opts)`. */
export function createPrism(opts: PrismOptions): Prism {
  return new Prism(opts);
}
