import { readFileSync } from "node:fs";
import { join } from "node:path";

const reference = (name) => `skills/efficiency/references/${name}.md`;
const quick = reference("quick-ladder");
const full = reference("design-and-code-simplicity");
const tests = reference("test-surface");
// The full review scenario includes tests in scope.
const review = ["skills/efficiency/SKILL.md", reference("human-communication"), quick, full, tests];

// Count selected documents only. Host discovery and provider usage are separate.
const guided = {
  base: [],
  debugging: [reference("debugging-feedback-economy")],
  verification: [reference("verification-economy")],
  repeatedEdits: [reference("repeatable-work-economy")],
  testChanges: [tests],
  quickDesign: [quick],
  quickDesignWithTests: [quick, tests],
  designRisk: [quick, full],
  review,
};

const limitsFile = new URL("./context-limits.json", import.meta.url);

export function measureContext(targets, limits = JSON.parse(readFileSync(limitsFile, "utf8"))) {
  const rows = [];
  function measure(host, root, guidance) {
    const scenarios = guidance ? guided : { base: [], reviewWithoutGuidance: review };
    for (const [scenario, files] of Object.entries(scenarios)) {
      const documents = guidance ? [guidance, ...files] : files;
      const limit = limits[scenario];
      if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error(`Invalid context limit for ${scenario}`);
      let characters = 0;
      let tokens = 0;
      for (const file of documents) {
        const text = readFileSync(join(root, file), "utf8");
        if (!text.trim()) throw new Error(`Empty context document in ${host} ${scenario}: ${file}`);
        characters += text.length;
        tokens += Math.ceil(text.length / 4);
      }
      const status = tokens > limit ? "FAIL" : tokens >= limit * 0.9 ? "WARN" : "OK";
      rows.push({ host, scenario, documents, characters, tokens, limit, status });
    }
  }
  measure("cursor", targets.cursor.path, "rules/response-simplicity.mdc");
  measure("codex-configured", targets.codex.path, "AGENTS.md");
  measure("codex-default", targets.codex.path);
  measure("opencode", targets.opencode.path);
  measure("agent-plugins", targets["agent-plugins"].path);
  return rows;
}

export function reportContext(targets) {
  const rows = measureContext(targets);
  console.log("Status | Target | Scenario | Characters | Estimated tokens / limit | Package documents");
  for (const { status, host, scenario, characters, tokens, limit, documents } of rows) {
    console.log(`${status} | ${host} | ${scenario} | ${characters} | ${tokens} / ${limit} | ${documents.join(", ") || "none"}`);
  }
  if (rows.some(({ status }) => status === "FAIL")) process.exitCode = 1;
}
