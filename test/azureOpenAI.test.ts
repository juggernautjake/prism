import { describe, it, expect } from "vitest";
import { azureOpenAI } from "../src/providers/azureOpenAI";
import { mockFetch } from "./helpers";

describe("azure openai adapter", () => {
  it("builds the deployment URL, passes roles through, and normalizes usage", async () => {
    const { fetchImpl, calls } = mockFetch({
      choices: [{ message: { content: "Answer." } }],
      model: "gpt-4o-2024-11-20",
      usage: { prompt_tokens: 9, completion_tokens: 3 },
    });

    const res = await azureOpenAI({
      apiKey: "az-key",
      endpoint: "https://my-res.openai.azure.com/",
      deployment: "gpt4o",
      fetchImpl,
    }).complete({
      messages: [
        { role: "system", content: "Be helpful." },
        { role: "user", content: "Hi" },
      ],
      maxTokens: 100,
    });

    expect(res).toMatchObject({
      text: "Answer.",
      provider: "azure",
      model: "gpt-4o-2024-11-20",
      usage: { inputTokens: 9, outputTokens: 3 },
    });

    const call = calls()[0]!;
    expect(call.url).toBe(
      "https://my-res.openai.azure.com/openai/deployments/gpt4o/chat/completions?api-version=2024-10-21",
    );
    expect(call.headers["api-key"]).toBe("az-key");
    expect(call.bodyJson).toMatchObject({
      max_tokens: 100,
      messages: [
        { role: "system", content: "Be helpful." },
        { role: "user", content: "Hi" },
      ],
    });
  });
});
