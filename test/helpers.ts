import { vi } from "vitest";

export interface FetchCall {
  url: string;
  init: RequestInit;
  bodyJson: unknown;
  headers: Record<string, string>;
}

/**
 * A fake `fetch` that returns `payload` and records what it was called with.
 * Use `fetchImpl` on any provider config to inject it.
 */
export function mockFetch(payload: unknown, opts: { ok?: boolean; status?: number } = {}) {
  const ok = opts.ok ?? true;
  const status = opts.status ?? 200;
  const fn = vi.fn(async (url: string, init: RequestInit) => ({
    ok,
    status,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  }));
  const calls = () =>
    fn.mock.calls.map(([url, init]): FetchCall => {
      const i = init as RequestInit;
      return {
        url: url as string,
        init: i,
        bodyJson: typeof i.body === "string" ? JSON.parse(i.body) : undefined,
        headers: (i.headers ?? {}) as Record<string, string>,
      };
    });
  return { fetchImpl: fn as unknown as typeof fetch, calls };
}
