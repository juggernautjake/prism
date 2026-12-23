import { describe, it, expect } from "vitest";
import { createPrism } from "../src/prism";
import type { Provider, ProviderName } from "../src/types";

/** A fake adapter that echoes which provider answered and the last user turn. */
function fake(name: ProviderName, tag: string): Provider {
  return {
    name,
    async complete(req) {
      return {
        text: `${tag}:${req.messages.at(-1)?.content ?? ""}`,
        provider: name,
        model: "m",
        usage: {},
        raw: null,
      };
    },
  };
}

describe("Prism router", () => {
  it("rejects an empty provider list", () => {
    expect(() => createPrism({ providers: [] })).toThrow(/at least one provider/);
  });

  it("uses the first provider as the default", async () => {
    const prism = createPrism({ providers: [fake("anthropic", "A"), fake("gemini", "G")] });
    const r = await prism.ask("hi");
    expect(r.provider).toBe("anthropic");
    expect(r.text).toBe("A:hi");
  });

  it("honors an explicit default", async () => {
    const prism = createPrism({
      providers: [fake("anthropic", "A"), fake("gemini", "G")],
      default: "gemini",
    });
    expect((await prism.ask("hi")).provider).toBe("gemini");
  });

  it("routes to a named provider", async () => {
    const prism = createPrism({ providers: [fake("anthropic", "A"), fake("gemini", "G")] });
    const r = await prism.complete({
      provider: "gemini",
      messages: [{ role: "user", content: "yo" }],
    });
    expect(r.text).toBe("G:yo");
  });

  it("throws for an unregistered provider", async () => {
    const prism = createPrism({ providers: [fake("anthropic", "A")] });
    await expect(
      prism.complete({ provider: "azure", messages: [{ role: "user", content: "x" }] }),
    ).rejects.toThrow(/not registered/);
  });

  it("compare() fans out and isolates per-provider errors", async () => {
    const boom: Provider = {
      name: "azure",
      async complete() {
        throw new Error("boom");
      },
    };
    const prism = createPrism({ providers: [fake("anthropic", "A"), boom] });
    const out = await prism.compare({ messages: [{ role: "user", content: "q" }] });
    expect(out.anthropic).toMatchObject({ text: "A:q" });
    expect(out.azure).toEqual({ error: "boom" });
  });
});
