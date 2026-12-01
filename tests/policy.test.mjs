import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import test from "node:test";
import { parseDocument } from "yaml";
import { userOnlySkills } from "../scripts/plugin-components.mjs";
import { defaultRoot, parseFrontmatter } from "../scripts/validate-plugin.mjs";
import { portableSkills } from "./helpers/plugin-surface.mjs";

const read = (path) => readFileSync(join(defaultRoot, path), "utf8");
const entries = (path, extension) => readdirSync(join(defaultRoot, path)).filter((name) => name.endsWith(extension)).sort();
const body = (text) => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();

test("public surface retains portable skills, matching commands and the Codex adapter", () => {
  const skills = readdirSync(join(defaultRoot, "skills")).filter((name) => existsSync(join(defaultRoot, "skills", name, "SKILL.md"))).sort();
  assert.deepEqual(skills, portableSkills);
  assert.deepEqual(entries("commands", ".md"), portableSkills.map((name) => `${name}.md`));
  assert.deepEqual(entries("agents", ".md"), ["efficiency-auditor.md", "rtk-filter-auditor.md"]);
  assert.deepEqual(entries("rules", ".mdc"), ["response-simplicity.mdc"]);
  const cursor = JSON.parse(read(".cursor-plugin/plugin.json"));
  assert.deepEqual(cursor.skills, portableSkills.map((name) => `./skills/${name}/SKILL.md`));
  assert.equal(JSON.parse(read(".codex-plugin/plugin.json")).skills, "./skills/");
  assert.deepEqual(readdirSync(join(defaultRoot, ".codex-plugin")), ["plugin.json"]);
  assert.deepEqual(readdirSync(join(defaultRoot, "adapters/codex/skills")), ["response-simplicity-setup"]);
});

test("Cursor commands resolve to the identically named shared skill", () => {
  for (const file of entries("commands", ".md")) {
    const fields = parseFrontmatter(join(defaultRoot, "commands", file));
    const link = read(`commands/${file}`).match(/\.\.\/skills\/([^/]+)\/SKILL\.md/);
    assert.ok(link, `${file} must delegate to a skill`);
    assert.equal(fields.name, basename(file, ".md"));
    assert.equal(link[1], fields.name);
  }
});

test("only install and RTK update opt out of model invocation, without file scoping", () => {
  assert.deepEqual([...userOnlySkills], ["install-new-release-from-repo", "rtk-update"]);
  const directories = [
    ...portableSkills.map((name) => `skills/${name}`),
    "adapters/codex/skills/response-simplicity-setup",
  ];
  for (const directory of directories) {
    const fields = parseFrontmatter(join(defaultRoot, directory, "SKILL.md"));
    const explicitOnly = userOnlySkills.includes(fields.name);
    assert.equal(fields["disable-model-invocation"] === true, explicitOnly, directory);
    assert.notEqual(fields.disable_model_invocation, true, directory);
    assert.equal(fields.paths, undefined, directory);
    assert.equal(fields.globs, undefined, directory);
    if (explicitOnly) assert.equal(existsSync(join(defaultRoot, directory, "agents", "openai.yaml")), false, directory);
    const metadata = `${directory}/agents/openai.yaml`;
    if (existsSync(join(defaultRoot, metadata))) {
      const document = parseDocument(read(metadata));
      assert.deepEqual(document.errors, [], metadata);
      assert.notEqual(document.toJS()?.policy?.allow_implicit_invocation, false, metadata);
    }
  }
  // Handoffs read the skill file. They do not require the target to stay in the model catalog.
  assert.match(read("skills/rtk-setup/SKILL.md"), /\]\(\.\.\/rtk-update\/SKILL\.md\)/);
  assert.match(read("skills/install-new-release-from-repo/SKILL.md"), /\]\(\.\.\/rtk-update\/SKILL\.md\)/);
  assert.match(read("skills/install-new-release-from-repo/SKILL.md"), /\]\(\.\.\/rtk-setup\/SKILL\.md\)/);
  assert.match(read("skills/efficiency/SKILL.md"), /`rtk-setup` or `rtk-filter-design`/);
  assert.doesNotMatch(read("skills/efficiency/SKILL.md"), /install-new-release-from-repo|rtk-update/);
});

test("communication and specialized references remain reachable through their entrypoints", () => {
  for (const name of portableSkills) assert.match(read(`skills/${name}/SKILL.md`), /references\/human-communication\.md/);
  const efficiency = read("skills/efficiency/SKILL.md");
  for (const name of ["change-communication", "task-economy", "verification-economy", "repeatable-work-economy", "debugging-feedback-economy", "rtk-evidence", "design-and-code-simplicity", "auditor"]) {
    assert.ok(efficiency.includes(`references/${name}.md`), `missing branch: ${name}`);
  }
  // The skill stays a router: branch detail lives in the references it selects.
  assert.ok(body(efficiency).split(/\s+/).length <= 450, "efficiency SKILL.md must stay a short router");
  assert.match(read("skills/context-optimization/SKILL.md"), /references\/agent-document-design\.md/);
  assert.match(read("skills/rtk-filter-design/SKILL.md"), /references\/filter-format\.md/);
  // Critical selection boundaries; these are instruction checks, not observations of model behavior.
  assert.match(efficiency, /Only for commit messages.*change communication/is);
  assert.match(efficiency, /full bounded challenge only.*explicitly requests.*material complexity risk/is);
  assert.match(read("skills/context-optimization/SKILL.md"), /Do not load that reference for ordinary human-facing documentation/i);
});

test("review and delegation preserve user authority", () => {
  const efficiency = read("skills/efficiency/SKILL.md");
  assert.match(efficiency, /Treat review, assessment, and analysis requests as read-only/i);
  assert.match(efficiency, /Change code only when the user explicitly asks/i);
  assert.match(efficiency, /Do not commit, push, or release unless the user separately requests/i);
  assert.match(efficiency, /user explicitly requests an independent pass/);
  assert.match(efficiency, /In Codex, delegate.*only after that explicit request/is);
  for (const [file, policy] of [["efficiency-auditor.md", "efficiency"], ["rtk-filter-auditor.md", "rtk-filter-design"]]) {
    const fields = parseFrontmatter(join(defaultRoot, "agents", file));
    assert.equal(fields.readonly, true);
    assert.equal(fields.model, "inherit");
    assert.ok(read(`agents/${file}`).includes(`../skills/${policy}/references/auditor.md`));
  }
});

test("change communication keeps review aids optional and uses existing evidence", () => {
  const communication = read("skills/efficiency/references/change-communication.md");
  assert.match(communication, /these additions are optional/i);
  assert.match(communication, /use existing evidence from authorized work/i);
  assert.doesNotMatch(read("rules/response-simplicity.mdc"), /change-communication/);
});

test("advisory branches do not independently authorize execution", () => {
  for (const name of ["verification-economy", "repeatable-work-economy", "debugging-feedback-economy"]) {
    assert.match(read(`skills/efficiency/references/${name}.md`), /does not authorize/i, name);
  }
});

test("speculative race and security guards require buy-in without a second copy", () => {
  const design = read("skills/efficiency/references/design-and-code-simplicity.md");
  const yagniEnd = design.indexOf("**KISS:**");
  const yagni = design.slice(design.indexOf("**YAGNI:**"), yagniEnd);
  assert.ok(yagniEnd > 0, "YAGNI must stay ahead of KISS");
  assert.match(yagni, /Before adding complexity for a speculative or vanishingly unlikely race, concurrency, or security edge case, explain the concrete failure mode, its likelihood, and the complexity cost to the user and get their buy-in/);
  assert.match(yagni, /Evidence-backed security, correctness, or data-loss risks, requirements the user stated, and existing protections need no extra buy-in/);
  assert.equal([...design.matchAll(/vanishingly unlikely/g)].length, 1);
  assert.doesNotMatch(read("skills/efficiency/references/auditor.md"), /vanishingly unlikely|extra buy-in/);
  assert.doesNotMatch(read("skills/efficiency/references/task-economy.md"), /vanishingly unlikely|extra buy-in/);
});

test("test-surface cues catch assertions an empty or default return would satisfy", () => {
  const design = read("skills/efficiency/references/design-and-code-simplicity.md");
  const start = design.indexOf("### Test surface");
  assert.ok(start >= 0, "Test surface section must exist");
  const surface = design.slice(start);
  const lines = surface.split("\n");
  const cue = "- tests whose assertions still hold when the implementation under test returns nothing or an empty or default value";
  assert.equal(lines.filter((line) => line === "- assertion-free coverage probes").length, 1);
  assert.equal(lines.filter((line) => line === cue).length, 1);
  assert.equal([...design.matchAll(/returns nothing or an empty or default value/g)].length, 1);
  assert.doesNotMatch(surface, /mutation score|mutator|CRAP|Halstead/);
});

test("shared RTK integration and filtering retain distinct host paths and native trust", () => {
  const entrypoint = read("skills/rtk-setup/SKILL.md");
  const integration = read("skills/rtk-setup/references/integration.md");
  for (const host of ["cursor", "codex"]) assert.ok(integration.includes(`](${host}.md)`));
  const setup = entrypoint + integration + read("skills/rtk-setup/references/cursor.md") + read("skills/rtk-setup/references/codex.md");
  for (const command of ["rtk --version", "rtk gain", "rtk init --show --agent cursor", "rtk init --codex --show", "rtk init --global --codex --dry-run", "--uninstall --dry-run"]) assert.ok(setup.includes(command));
  assert.match(setup, /do not run Cursor or Codex setup commands/i);
  const filter = read("skills/rtk-filter-design/SKILL.md") + read("skills/rtk-filter-design/references/filter-format.md");
  assert.match(filter, /rtk verify --require-all/);
  assert.match(filter, /re-trust/i);
  assert.match(filter, /complete and exact paths.*exit status.*machine-consumed or piped output/is);
  assert.match(read("skills/efficiency/references/rtk-evidence.md"), /not provider-billed tokens/);
});

test("RTK 1.0.0 compatibility notes stay in setup, evidence, and filter guidance", () => {
  const integration = read("skills/rtk-setup/references/integration.md");
  assert.match(integration, /rtk bypass <command>/);
  assert.match(integration, /`rtk proxy` remains an alias of `rtk bypass`/);
  assert.match(integration, /`rtk llm-proxy` is a different command/);
  const lifecycle = read("skills/rtk-setup/references/lifecycle.md");
  assert.match(lifecycle, /keeps `rtk proxy` as an alias of `rtk bypass` and removes `--ultra-compact`/);
  assert.match(lifecycle, /excludes very large outputs from the headline rate/);
  assert.match(lifecycle, /BUSL-1\.1 engine code with an Additional Use Grant/);
  assert.match(lifecycle, /Apache-2\.0 edition is `rtk-oss`/);
  assert.match(lifecycle, /updater never switches editions silently/);
  assert.match(lifecycle, /cargo install --git https:\/\/github\.com\/rtk-ai\/rtk --tag vX --locked rtk/);
  assert.match(read("skills/efficiency/references/rtk-evidence.md"), /Gain rates from RTK 1\.0 onward are not 1:1 comparable with 0\.x rates/);
  for (const path of ["skills/rtk-filter-design/references/filter-format.md", "skills/rtk-filter-design/references/auditor.md"]) {
    const filters = read(path);
    assert.match(filters, /schema_version = 1/, path);
    assert.match(filters, /\.rtk\/pipeline\.toml/, path);
    assert.match(filters, /\.rtk\/pipelines\/\*\.toml/, path);
    assert.match(filters, /rtk trust/, path);
    assert.match(filters, /rtk untrust/, path);
    assert.match(filters, /Pipelines do not replace filters, and their hook rules apply to Claude Code only/, path);
  }
  assert.match(read("skills/rtk-setup/references/cursor.md"), /RTK 0\.51\.0/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /RTK 0\.50\.0/);
  for (const host of ["cursor", "codex"]) {
    const text = read(`skills/rtk-setup/references/${host}.md`);
    assert.match(text, /verified with RTK 1\.0\.0, and hook registration is unchanged/);
    assert.match(text, new RegExp(`rtk hook check --agent ${host} '<command>'`));
  }
});

test("RTK 1.2.0 source notes stay scoped and do not claim a live re-verification", () => {
  const evidence = read("skills/efficiency/references/rtk-evidence.md");
  assert.match(evidence, /windowed `rtk read`/);
  assert.match(evidence, /separates the line number and the text with a tab/);
  assert.match(evidence, /omit passthrough, fallback, bypass, proxy/);
  assert.match(evidence, /rtk cc-economics/);
  assert.match(evidence, /did not run `rtk gain`/);
  const lifecycle = read("skills/rtk-setup/references/lifecycle.md");
  assert.match(lifecycle, /\[RTK 1\.2\.0\]\(https:\/\/github\.com\/rtk-ai\/rtk\/releases\/tag\/v1\.2\.0\)/);
  assert.match(lifecycle, /static musl builds/);
  assert.match(lifecycle, /aarch64-unknown-linux-musl/);
  assert.match(lifecycle, /This helper does not download deb, rpm, or tarball assets/);
  const integration = read("skills/rtk-setup/references/integration.md");
  assert.match(integration, /rtk init -g --opencode/);
  assert.match(integration, /~\/\.config\/opencode\/plugins\/rtk\.ts/);
  assert.match(integration, /cannot be combined with `--codex`/);
  assert.match(integration, /prefix external programs/);
  assert.match(integration, /uv run/);
  assert.match(integration, /hooks\.wrap_fish_scripts/);
  assert.match(integration, /occupied loopback port/);
  assert.match(integration, /were not executed here/);
  for (const host of ["cursor", "codex"]) {
    const text = read(`skills/rtk-setup/references/${host}.md`);
    assert.match(text, /verified with RTK 1\.0\.0, and hook registration is unchanged/);
    assert.match(text, new RegExp(`The RTK 1\\.3\\.0 source still registers \`rtk hook ${host}\``));
    assert.match(text, /live registration on 1\.3\.0 remains unverified/);
    assert.doesNotMatch(text, /verified with RTK 1\.3\.0/);
  }
  assert.match(read("skills/rtk-setup/references/cursor.md"), /cli-config\.json/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /exits 2/);
  for (const path of ["skills/rtk-filter-design/references/filter-format.md", "skills/rtk-filter-design/references/auditor.md"]) {
    const filters = read(path);
    assert.match(filters, /mode = "swap"/, path);
    assert.match(filters, /schema_version = 1/, path);
    assert.match(filters, /were not executed here/, path);
  }
  assert.match(read("skills/rtk-filter-design/references/filter-format.md"), /bare `rtk ls`/);
  assert.match(read("skills/rtk-filter-design/references/filter-format.md"), /git ls-tree --name-only/);
  assert.match(read("docs/usage.md"), /static musl builds/);
  assert.match(read("CHANGELOG.md"), /Reconcile RTK instructions with stable 1\.2\.0/);
});

test("RTK 1.2.1 source notes stay scoped and do not claim a live re-verification", () => {
  const evidence = read("skills/efficiency/references/rtk-evidence.md");
  assert.match(evidence, /tracking\.history_days/);
  assert.match(evidence, /Across a team\? Spend by team and person, budgets, audit: pro\.rtk-ai\.app/);
  assert.match(evidence, /rtk: tracking database was not upgraded:/);
  assert.match(evidence, /did not run `rtk gain`/);
  assert.match(evidence, /did not run a cleanup/);
  const lifecycle = read("skills/rtk-setup/references/lifecycle.md");
  assert.match(lifecycle, /\[RTK 1\.2\.1\]\(https:\/\/github\.com\/rtk-ai\/rtk\/releases\/tag\/v1\.2\.1\)/);
  assert.match(lifecycle, /leaves this helper's Homebrew, Cargo, and Winget commands unchanged/);
  assert.match(lifecycle, /were not executed here/);
  const integration = read("skills/rtk-setup/references/integration.md");
  assert.match(integration, /PATH` before `RTK_BIN|own `PATH` first/);
  assert.match(integration, /RTK_BIN` was ignored/);
  assert.match(integration, /audit;\/usr\/local\/bin\/rtk hook codex/);
  assert.match(integration, /rtk-rewrite\.sh/);
  assert.match(integration, /hook integrity check FAILED/);
  assert.match(integration, /--ultra-compact/);
  assert.match(integration, /was not executed here/);
  assert.match(read("skills/rtk-setup/references/cursor.md"), /one word whose file name is `rtk-rewrite\.sh`/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /surrounded only by line feeds is still that handler/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /The v1\.3\.0 source still skips that rewrite/);
  assert.match(read("docs/usage.md"), /tracking\.history_days/);
  assert.match(read("CHANGELOG.md"), /Reconcile RTK instructions with stable 1\.2\.1/);
  for (const path of ["skills/rtk-setup/references/cursor.md", "skills/rtk-setup/references/codex.md", "skills/rtk-setup/references/integration.md", "skills/efficiency/references/rtk-evidence.md"]) {
    assert.doesNotMatch(read(path), /verified with RTK 1\.2\.1/, path);
    assert.doesNotMatch(read(path), /was executed here/, path);
  }
});

test("RTK 1.3.0 source notes stay scoped and do not claim a live re-verification", () => {
  const evidence = read("skills/efficiency/references/rtk-evidence.md");
  assert.match(evidence, /By Command \(unfiltered\)/);
  assert.match(evidence, /output_accounting/);
  assert.match(evidence, /retrieved_output_tokens/);
  assert.match(evidence, /Monday through Sunday/);
  assert.match(evidence, /did not run `rtk gain`/);
  const lifecycle = read("skills/rtk-setup/references/lifecycle.md");
  assert.match(lifecycle, /\[RTK 1\.3\.0\]\(https:\/\/github\.com\/rtk-ai\/rtk\/releases\/tag\/v1\.3\.0\)/);
  assert.match(lifecycle, /leaves this helper's Homebrew, Cargo, and Winget commands unchanged/);
  assert.match(lifecycle, /recall_events/);
  assert.match(lifecycle, /were not executed here/);
  const integration = read("skills/rtk-setup/references/integration.md");
  assert.match(integration, /RTK\.EXE" hook codex/);
  assert.match(integration, /whole line/);
  assert.match(integration, /Remote Control/);
  assert.match(integration, /rtk rewrite --/);
  assert.match(integration, /0\.25\.0/);
  assert.match(integration, /git commit -m x && D=1/);
  assert.match(integration, /was not executed here/);
  assert.match(read("skills/rtk-setup/references/cursor.md"), /`RTK\.EXE hook cursor` is not that command/);
  assert.match(read("skills/rtk-setup/references/cursor.md"), /still holds in the v1\.3\.0 source/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /The v1\.3\.0 source still skips that rewrite/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /whole line/);
  const filters = read("skills/rtk-filter-design/references/filter-format.md");
  assert.match(filters, /git status && \.\/run-suite\.sh/);
  assert.match(filters, /jj log/);
  assert.match(filters, /last 50 lines/);
  assert.match(filters, /nix search/);
  assert.match(filters, /were not executed here/);
  assert.match(read("skills/rtk-filter-design/references/auditor.md"), /only `nix search` is compacted/);
  assert.match(read("docs/usage.md"), /output_accounting/);
  assert.match(read("docs/usage.md"), /whole line/);
  assert.match(read("CHANGELOG.md"), /Reconcile RTK instructions with stable 1\.3\.0/);
  for (const path of ["skills/rtk-setup/references/cursor.md", "skills/rtk-setup/references/codex.md", "skills/rtk-setup/references/integration.md", "skills/efficiency/references/rtk-evidence.md", "skills/rtk-filter-design/references/filter-format.md"]) {
    assert.doesNotMatch(read(path), /verified with RTK 1\.3\.0/, path);
    assert.doesNotMatch(read(path), /was executed here/, path);
  }
});

test("documented RTK processor fixtures include each host's required input fields", () => {
  const fixture = (host) => {
    // Metadata examples may precede the processor payload's tool_input envelope.
    const fixtures = [...read(`skills/rtk-setup/references/${host}.md`).matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)]
      .map(([, json]) => JSON.parse(json))
      .filter((payload) => payload !== null && typeof payload === "object" && Object.hasOwn(payload, "tool_input"));
    assert.equal(fixtures.length, 1, `${host} must document exactly one processor fixture with tool_input`);
    return fixtures[0];
  };
  const cursor = fixture("cursor");
  assert.equal(cursor.tool_name, "Shell");
  assert.equal(cursor.tool_input.command, "git status --short");
  const codex = fixture("codex");
  assert.equal(codex.hook_event_name, "PreToolUse");
  assert.equal(codex.tool_name, "Bash");
  // RTK 0.50.0 silently passes through a payload without this field.
  assert.equal(codex.permission_mode, "default");
  assert.equal(codex.tool_input.command, "git status --short");
  assert.equal(codex.tool_input.timeout_ms, 1000);
});

test("global response guidance remains opt-in and identical to the Cursor rule", () => {
  const rule = read("rules/response-simplicity.mdc");
  const canonical = read("adapters/codex/skills/response-simplicity-setup/references/response-simplicity.md");
  assert.equal(parseFrontmatter(join(defaultRoot, "rules/response-simplicity.mdc")).alwaysApply, true);
  assert.equal(body(rule), canonical.trim());
  assert.match(body(rule), /Write rules, skills, commands, and `AGENTS\.md` in English/);
  assert.match(body(rule), /Write code in English/);
  const setup = read("adapters/codex/skills/response-simplicity-setup/SKILL.md");
  for (const text of ["AGENTS.override.md", "AGENTS.md", "geldmacher-efficiency:response-simplicity:start", "geldmacher-efficiency:response-simplicity:end"]) assert.ok(setup.includes(text));
  // The always-applied guidance routes ordinary work to existing references that the skill also selects.
  const routed = [...body(rule).matchAll(/`(skills\/efficiency\/references\/[a-z-]+\.md)`/g)].map((match) => match[1]);
  assert.ok(routed.length >= 3, "rule must route to efficiency references");
  for (const path of routed) {
    assert.ok(existsSync(join(defaultRoot, path)), `rule routes to missing ${path}`);
    assert.ok(read("skills/efficiency/SKILL.md").includes(path.replace("skills/efficiency/", "")), `skill must also select ${path}`);
  }
  assert.match(setup, /show the exact diff and wait for explicit user approval/);
  assert.match(setup, /Removal deletes only the marked block/);
  assert.match(setup, /equivalent unmarked guidance already exists, stop/i);
  assert.match(setup, /start a new Codex task/i);
});

test("vendored schemas remain pinned to their independently recorded hashes", () => {
  for (const [path, expected] of [
    ["schemas/plugin.schema.json", "732a1163ae72844f1cccc8bb9ea9a018ad013a35b47be4551bf9bdbc1d29234a"],
    ["schemas/agent-plugins/1.0.0/plugin.schema.json", "0a4aad95ce337878ad38802ebf0daa3fde76abe3f65400c86bcbb1ec0b3ab883"],
  ]) {
    assert.equal(createHash("sha256").update(read(path)).digest("hex"), expected);
    assert.ok(read("schemas/README.md").includes(expected));
  }
});

test("CI and local development use the same release gate", () => {
  const scripts = JSON.parse(read("package.json")).scripts;
  assert.equal(scripts.validate, "node scripts/validate-plugin.mjs");
  assert.equal(scripts["check:links"], "node scripts/check-links.mjs");
  assert.match(scripts["release-check"], /npm run check:targets.*npm run validate.*npm run check:links.*npm test/);
  assert.match(read(".github/workflows/validate.yml"), /run: npm run release-check/);
});
