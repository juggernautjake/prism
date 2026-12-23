# prism

**One prism, many models.** A tiny, zero-dependency TypeScript interface over three public cloud AI platforms — **Anthropic Claude**, **Google Gemini**, and **Azure OpenAI** — behind one clean API.

[![CI](https://github.com/juggernautjake/prism/actions/workflows/ci.yml/badge.svg)](https://github.com/juggernautjake/prism/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)
![Dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen.svg)

Your app talks in one set of shapes; each provider adapter translates to and from its own wire format. Swap a model, or ask all three at once, without touching your calling code.

```ts
import { createPrism, anthropic, gemini, azureOpenAI } from "prism-llm";

const prism = createPrism({
  providers: [
    anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! }),
    gemini({ apiKey: process.env.GEMINI_API_KEY! }),
    azureOpenAI({
      apiKey: process.env.AZURE_OPENAI_API_KEY!,
      endpoint: process.env.AZURE_OPENAI_ENDPOINT!,
      deployment: "gpt-4o",
    }),
  ],
});

// Route to one model (the first provider is the default)...
const a = await prism.ask("Give me a haiku about surveying.");

// ...name a specific one...
const g = await prism.complete({
  provider: "gemini",
  messages: [{ role: "user", content: "Same, but funnier." }],
});

// ...or ask all three and compare.
const all = await prism.compare({
  messages: [{ role: "user", content: "What is a benchmark in surveying?" }],
});
```

## Why it exists

Every provider has its own SDK, its own idea of roles (Gemini calls the assistant `model`), its own place for the system prompt (Anthropic has a top-level field; Azure uses a system message), and its own response shape. That lock-in makes it painful to compare models or switch later. Prism is the thin, honest layer that normalizes all of that — small enough to read in one sitting, which is the point: it's also a worked example of the **adapter pattern** against real cloud APIs. See [`WALKTHROUGH.md`](./WALKTHROUGH.md).

## What it covers

| Provider | Factory | Auth | Model chosen by |
| --- | --- | --- | --- |
| Anthropic Claude | `anthropic()` | `x-api-key` header | `model` |
| Google Gemini | `gemini()` | `x-goog-api-key` header | `model` (in URL) |
| Azure OpenAI | `azureOpenAI()` | `api-key` header | `deployment` (in URL) |

## Install

```bash
npm install prism-llm
```

Requires Node 18+ (uses the built-in global `fetch` — no HTTP library pulled in).

## Configure

Copy `.env.example` to `.env` and set only the providers you want:

```bash
cp .env.example .env
```

`.env` is gitignored. Keys are never logged.

## The API

- **`createPrism({ providers, default? })`** → a `Prism`.
- **`prism.ask(prompt, opts?)`** — single-turn convenience.
- **`prism.complete(request)`** — full control; `request.provider` picks the adapter, else the default.
- **`prism.compare(request, names?)`** — runs the request against several providers in parallel; each failure is isolated so one bad key can't sink the batch.
- **`prism.providers`** — the registered provider names.

Every call returns the same `CompletionResponse`: `{ text, provider, model, usage, raw }`. Need something provider-specific? It's all in `raw`.

## Try it

```bash
npm install
npm test                 # unit tests, fully mocked — no keys needed
npm run example:compare -- "In one sentence, what is a land survey?"
```

## A note on model IDs

Model names change often. Prism has sensible defaults but treats the model as **your** choice — set `ANTHROPIC_MODEL` / `GEMINI_MODEL` / your Azure deployment to whatever you currently have access to.

## License

MIT © Jacob Maddux
