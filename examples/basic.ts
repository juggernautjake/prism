/**
 * Smallest possible use: one provider, one prompt.
 *   npm run example:basic
 */
import { createPrism, anthropic } from "../src/index";

try {
  (process as unknown as { loadEnvFile?: () => void }).loadEnvFile?.();
} catch {
  /* no .env file — rely on the ambient environment */
}

const key = process.env.ANTHROPIC_API_KEY;
if (!key) {
  console.error("Set ANTHROPIC_API_KEY in .env (copy .env.example first).");
  process.exit(1);
}

const prism = createPrism({
  providers: [anthropic({ apiKey: key, defaultModel: process.env.ANTHROPIC_MODEL })],
});

const res = await prism.ask("Say hello in one short sentence.");
console.log(res.text);
console.log(`[${res.provider} · ${res.model}]`);
