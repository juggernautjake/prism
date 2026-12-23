# prism — a walkthrough

This document exists so you can understand the whole library, not just use it. It's short on purpose: the code is ~400 lines, and every design choice here is one you'll reuse in bigger systems. Read it top to bottom with the files open.

---

## 1. The one idea: the adapter pattern

Three vendors. Three different HTTP APIs. One problem: if your app calls each SDK directly, your business logic gets tangled up in each vendor's quirks, and switching models means rewriting code.

The fix is a classic **adapter**: define *your own* interface, then write a small translator ("adapter") per vendor that conforms to it.

```
your app ──talks──▶  Prism (router)  ──picks──▶  Provider adapter  ──HTTP──▶  vendor API
          CompletionRequest/Response            (anthropic/gemini/azure)
```

Our interface is three types in `src/types.ts` and one method:

```ts
interface Provider {
  readonly name: ProviderName;
  complete(req: CompletionRequest): Promise<CompletionResponse>;
}
```

Everything else in the library is either a `Provider` implementation or the router that holds them. If you learn one thing here, learn this: **own the interface at your boundary, and let adapters absorb the chaos outside it.**

---

## 2. The normalized shapes (`src/types.ts`)

`CompletionRequest` is deliberately small: `messages`, optional `model`, `maxTokens`, `temperature`, `signal`. `CompletionResponse` is `{ text, provider, model, usage, raw }`.

Two decisions worth noticing:

- **`messages` uses three roles** (`system` / `user` / `assistant`). That's the lowest common denominator across all three vendors. Each adapter maps *from* this to the vendor's shape.
- **`raw` is always included.** A normalizing layer that hides everything is a cage. Keeping the untouched vendor response means you never have to abandon Prism when you need one vendor-specific field. Normalize the 95% you share; expose the rest.

---

## 3. One HTTP helper, injectable (`src/util/http.ts`)

Every adapter POSTs JSON and reads JSON. So there's exactly one helper, `postJson`, and it does three jobs:

1. **Sets `content-type` and merges per-call headers.** Auth differs per vendor, so headers are a parameter.
2. **Turns any non-2xx into a typed `ProviderHttpError`** carrying the status and body. One predictable failure mode across all providers beats three different ones.
3. **Takes an injectable `fetchImpl`.** This is the testing seam — see §6. Defaulting to `globalThis.fetch` means zero dependencies on Node 18+.

> **Pattern to keep:** when you wrap a side-effecting primitive (`fetch`, a DB client, the clock), make the primitive an injectable parameter with a sane default. Production passes nothing; tests pass a fake. No mocking framework magic required.

---

## 4. Where the three APIs actually differ

This is the interesting part — the real-world knowledge the adapters encode.

**Anthropic (`providers/anthropic.ts`).** The system prompt is **not** a message; it's a top-level `system` field. So the adapter *lifts* `system` turns out of `messages` and joins them. `max_tokens` is **required**. Auth is `x-api-key` plus an `anthropic-version` header. The reply is an array of content blocks; we keep only `type: "text"` and concatenate.

**Gemini (`providers/gemini.ts`).** The assistant role is called **`model`**, so we rename `assistant → model`. The system prompt goes in `systemInstruction`. Messages are `contents[].parts[].text`. The key goes in the `x-goog-api-key` header (not the URL query, so it stays out of logs). The model name is in the **URL path** (`/models/{model}:generateContent`).

**Azure OpenAI (`providers/azureOpenAI.ts`).** The odd one out: you don't pass a model, you pass a **deployment** name that lives in the URL path, and that deployment *is* the model choice. Auth is an `api-key` header. Its chat format already matches our roles, so system/user/assistant pass straight through — the least translation of the three.

Seeing these side by side is the whole educational payoff: "an LLM chat API" is a fuzzy idea, and every vendor drew the lines differently.

---

## 5. The router (`src/prism.ts`)

`Prism` is a `Map<ProviderName, Provider>` plus a default. Small methods:

- `complete(req)` strips the `provider` field and forwards the rest to the chosen adapter.
- `ask(prompt)` is sugar for a one-message `complete`.
- `compare(req, names?)` fans out with `Promise.all` and wraps each call in try/catch so **one provider's failure becomes `{ error }` instead of rejecting the whole batch.** That isolation is what makes `compare` safe to point at three keys when one might be missing.

---

## 6. The tests (`test/`)

No network, no real keys, fast. The trick is §3's injectable `fetchImpl`. `test/helpers.ts` builds a fake `fetch` that returns a canned payload and records every call, so each test asserts two things:

1. **The outgoing request** — correct URL, headers, and translated body (did we really lift the system prompt? rename `assistant` to `model`? put the key in the right header?).
2. **The normalized response** — did we read the vendor's shape into our `CompletionResponse` correctly?

`prism.test.ts` uses tiny hand-written fake providers (not even HTTP) to test routing and `compare`'s error isolation. Testing behavior through your own interface, with fakes at the boundary, is exactly how you'd test a larger system.

---

## 7. Extending it — add a fourth provider

1. Create `src/providers/yourVendor.ts` exporting a factory that returns a `Provider`.
2. Map `CompletionRequest` → the vendor body; call `postJson`; map the response back.
3. Add the name to `ProviderName` in `types.ts`.
4. Re-export from `index.ts`.
5. Write one test with a mocked `fetchImpl`.

That's the entire surface area. If adding a provider ever needs changes outside these five spots, the abstraction has sprung a leak worth fixing.

---

## 8. Things deliberately left out

Honest scope matters as much as features. Not here (yet): streaming, tool/function calling, images, retries/backoff, and token-based cost estimates. Each is a reasonable next chapter — streaming would change `complete` to also offer an async iterator; retries would wrap `postJson`. The current code is the smallest thing that clearly teaches the pattern and actually works.
