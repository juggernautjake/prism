/**
 * A single tiny POST-JSON helper, shared by every provider.
 *
 * Two deliberate choices make the adapters easy to read and easy to test:
 *   1. It throws a typed `ProviderHttpError` on any non-2xx, with the body
 *      attached, so callers get one predictable failure mode.
 *   2. `fetchImpl` is injectable, so tests pass a fake and never hit the network.
 */

/** Thrown when a provider returns a non-2xx status. */
export class ProviderHttpError extends Error {
  constructor(
    public readonly provider: string,
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`${provider} request failed (${status}): ${body.slice(0, 500)}`);
    this.name = "ProviderHttpError";
  }
}

export interface PostJsonOptions {
  url: string;
  headers: Record<string, string>;
  body: unknown;
  /** Used only to label errors. */
  provider: string;
  signal?: AbortSignal;
  /** Inject a fetch implementation (tests pass a mock). Defaults to global fetch. */
  fetchImpl?: typeof fetch;
}

export async function postJson<T>(opts: PostJsonOptions): Promise<T> {
  const doFetch = opts.fetchImpl ?? globalThis.fetch;
  if (!doFetch) {
    throw new Error(
      "No fetch available. Use Node 18+ (global fetch) or pass a fetchImpl.",
    );
  }

  const res = await doFetch(opts.url, {
    method: "POST",
    headers: { "content-type": "application/json", ...opts.headers },
    body: JSON.stringify(opts.body),
    signal: opts.signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ProviderHttpError(opts.provider, res.status, text);
  }

  return (await res.json()) as T;
}
