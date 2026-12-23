import { describe, it, expect } from "vitest";
import { gemini } from "../src/providers/gemini";
import { mockFetch } from "./helpers";

describe("gemini adapter", () => {
  it("renames assistant->model, uses systemInstruction, and reads candidates", async () => {
    const { fetchImpl, calls } = mockFetch({
      candidates: [{ content: { parts: [{ text: "Sure." }] } }],
      usageMetadata: { promptTokenCount: 7, candidatesTokenCount: 2 },
      modelVersion: "gemini-2.0-flash-001",
    });

    const res = await gemini({ apiKey: "g-key", fetchImpl }).complete({
      messages: [
        { role: "system", content: "Answer in one word." },
        { role: "user", content: "Ping?" },
        { role: "assistant", content: "Pong." },
        { role: "user", content: "Again?" },
      ],
      model: "gemini-2.0-flash",
    });

    expect(res).toMatchObject({
      text: "Sure.",
      provider: "gemini",
      model: "gemini-2.0-flash-001",
      usage: { inputTokens: 7, outputTokens: 2 },
    });

    const call = calls()[0]!;
    expect(call.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
    );
    expect(call.headers["x-goog-api-key"]).toBe("g-key");
    expect(call.bodyJson).toMatchObject({
      systemInstruction: { parts: [{ text: "Answer in one word." }] },
      contents: [
        { role: "user", parts: [{ text: "Ping?" }] },
        { role: "model", parts: [{ text: "Pong." }] },
        { role: "user", parts: [{ text: "Again?" }] },
      ],
    });
  });

  it("omits generationConfig when nothing is set", async () => {
    const { fetchImpl, calls } = mockFetch({
      candidates: [{ content: { parts: [{ text: "ok" }] } }],
    });
    await gemini({ apiKey: "k", fetchImpl }).complete({
      messages: [{ role: "user", content: "hi" }],
    });
    expect((calls()[0]!.bodyJson as Record<string, unknown>).generationConfig).toBeUndefined();
  });
});
