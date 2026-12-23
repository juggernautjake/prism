/**
 * Ask every configured model the same thing and print the answers side by side.
 *   npm run example:compare -- "your question here"
 *
 * Only the providers whose keys are present in .env are included, so this works
 * with one, two, or all three configured.
 */
import {
  createPrism,
  anthropic,
  gemini,
  azureOpenAI,
  type Provider,
} from "../src/index";

try {
  (process as unknown as { loadEnvFile?: () => void }).loadEnvFile?.();
} catch {
  /* no .env file — rely on the ambient environment */
}

function buildProviders(): Provider[] {
  const providers: Provider[] = [];

  if (process.env.ANTHROPIC_API_KEY) {
    providers.push(
      anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
        defaultModel: process.env.ANTHROPIC_MODEL,
      }),
    );
  }

  if (process.env.GEMINI_API_KEY) {
    providers.push(
      gemini({
        apiKey: process.env.GEMINI_API_KEY,
        defaultModel: process.env.GEMINI_MODEL,
      }),
    );
  }

  const { AZURE_OPENAI_API_KEY, AZURE_OPENAI_ENDPOINT, AZURE_OPENAI_DEPLOYMENT } = process.env;
  if (AZURE_OPENAI_API_KEY && AZURE_OPENAI_ENDPOINT && AZURE_OPENAI_DEPLOYMENT) {
    providers.push(
      azureOpenAI({
        apiKey: AZURE_OPENAI_API_KEY,
        endpoint: AZURE_OPENAI_ENDPOINT,
        deployment: AZURE_OPENAI_DEPLOYMENT,
        apiVersion: process.env.AZURE_OPENAI_API_VERSION,
      }),
    );
  }

  return providers;
}

const prompt =
  process.argv.slice(2).join(" ") || "In one sentence, what is a land survey?";

const providers = buildProviders();
if (providers.length === 0) {
  console.error(
    "No providers configured. Copy .env.example to .env and set at least one key.",
  );
  process.exit(1);
}

const prism = createPrism({ providers });
console.log(`\nAsking ${providers.length} model(s): "${prompt}"\n`);

const results = await prism.compare({
  messages: [{ role: "user", content: prompt }],
  maxTokens: 200,
});

for (const [name, r] of Object.entries(results)) {
  const rule = "─".repeat(Math.max(0, 44 - name.length));
  console.log(`── ${name} ${rule}`);
  if ("error" in r) {
    console.log(`  error: ${r.error}\n`);
  } else {
    const usage = `in ${r.usage.inputTokens ?? "?"} / out ${r.usage.outputTokens ?? "?"}`;
    console.log(`  ${r.text.trim()}\n  [${r.model} · ${usage}]\n`);
  }
}
