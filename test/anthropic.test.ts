import { describe, it, expect } from "vitest";
import { anthropic } from "../src/providers/anthropic";
import { ProviderHttpError } from "../src/util/http";
import { mockFetch } from "./helpers";

describe("anthropic adapter", () => {
  it("lifts the system prompt, maps turns, and normalizes the response", async () => {
    const { fetchImpl, calls } = mockFetch({
      content: [{ type: "text", text: "Hi there." }],
      model: "claude-test",
      usage: { input_tokens: 12, output_tokens: 5 },
    });

    const res = await anthropic({ apiKey: "sk-test", fetchImpl }).complete({
      messages: [
        { role: "system", content: "Be brief." },
        { role: "user", content: "Hello" },
      ],
      model: "claude-test",
      maxTokens: 64,
      temperature: 0.2,
    });

    expect(res).toMatchObject({
      text: "Hi there.",
      provider: "anthropic",
      model: "claude-test",
      usage: { inputTokens: 12, outputTokens: 5 },
    });

    const call = calls()[0]!;
    expect(call.url).toBe("https://api.anthropic.com/v1/messages");
    expect(call.headers["x-api-key"]).toBe("sk-test");
    expect(call.headers["anthropic-version"]).toBe("2023-06-01");
    expect(call.bodyJson).toMatchObject({
      model: "claude-test",
      max_tokens: 64,
      temperature: 0.2,
      system: "Be brief.",
      messages: [{ role: "user", content: "Hello" }],
    });
  });

  it("joins multiple text blocks", async () => {
    const { fetchImpl } = mockFetch({
      content: [
        { type: "text", text: "one " },
        { type: "tool_use" },
        { type: "text", text: "two" },
      ],
      model: "m",
    });
    const res = await anthropic({ apiKey: "k", fetchImpl }).complete({
      messages: [{ role: "user", content: "x" }],
    });
    expect(res.text).toBe("one two");
  });

  it("throws ProviderHttpError on a non-2xx", async () => {
    const { fetchImpl } = mockFetch({ error: "nope" }, { ok: false, status: 401 });
    await expect(
      anthropic({ apiKey: "bad", fetchImpl }).complete({
        messages: [{ role: "user", content: "x" }],
      }),
    ).rejects.toBeInstanceOf(ProviderHttpError);
  });
});
