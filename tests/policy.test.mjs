import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { parseDocument } from "yaml";
import { userOnlySkills } from "../scripts/plugin-components.mjs";
import { defaultRoot, parseFrontmatter } from "../scripts/validate-plugin.mjs";
import { portableSkills } from "./helpers/plugin-surface.mjs";

const read = (path) => readFileSync(join(defaultRoot, path), "utf8");
const entries = (path, extension) => readdirSync(join(defaultRoot, path)).filter((name) => name.endsWith(extension)).sort();
const body = (text) => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();

// Keep each condition with its action. Keyword matches alone can miss "skip" or "no risk".
function assertInstructions(text, ...instructions) {
  const sentences = text.split(/\r?\n|(?<=\.) +/);
  for (const instruction of instructions) {
    assert.ok(sentences.includes(instruction), `Missing or changed instruction: ${instruction}`);
  }
}

test("public surface retains portable skills and the Codex adapter", () => {
  const skills = readdirSync(join(defaultRoot, "skills")).filter((name) => existsSync(join(defaultRoot, "skills", name, "SKILL.md"))).sort();
  assert.deepEqual(skills, portableSkills);
  assert.equal(existsSync(join(defaultRoot, "commands")), false);
  assert.deepEqual(entries("agents", ".md"), ["efficiency-auditor.md", "rtk-filter-auditor.md"]);
  assert.deepEqual(entries("rules", ".mdc"), ["response-simplicity.mdc"]);
  const cursor = JSON.parse(read(".cursor-plugin/plugin.json"));
  assert.deepEqual(cursor.skills, portableSkills.map((name) => `./skills/${name}/SKILL.md`));
  assert.equal(cursor.commands, undefined);
  assert.equal(JSON.parse(read(".codex-plugin/plugin.json")).skills, "./skills/");
  assert.deepEqual(readdirSync(join(defaultRoot, ".codex-plugin")), ["plugin.json"]);
  assert.deepEqual(readdirSync(join(defaultRoot, "adapters/codex/skills")), ["response-simplicity-setup"]);
});

test("release installation and RTK update opt out of implicit model invocation", () => {
  assert.deepEqual([...userOnlySkills], ["efficiency-install-release", "rtk-update"]);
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
  assert.match(read("skills/efficiency/SKILL.md"), /`rtk-setup` or `rtk-filter-design`/);
  assert.doesNotMatch(read("skills/efficiency/SKILL.md"), /efficiency-install-release|rtk-update/);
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

test("answer-only designs require the packaged check without expanding the user's scope", () => {
  const guidance = body(read("rules/response-simplicity.mdc"));
  assertInstructions(guidance,
    "Follow the requested output format before applying any presentation defaults.",
    "For code or examples only, return exactly the requested items with no introduction, explanation or closing offer.",
    "Use the language of the current request unless the user specifies another language.",
    "Before proposing or implementing a new abstraction, layer or configuration, read the quick ladder even for a small, answer-only request.",
    "For a self-contained example, use the supplied facts and skip workspace searches.",
    "Read the matching files directly without invoking the `efficiency` skill for ordinary work.",
    "Use the host's read-only file tool before choosing the solution unless the text is already loaded.",
    "Resolve paths from the active `geldmacher-efficiency` package root, one directory above `rules/` in Grok Build or beside the plugin's root `AGENTS.md` in Codex.",
    "If only the installed `skills/efficiency/SKILL.md` path is visible, open the files in its adjacent `references/` directory.",
    "Never guess a cache version or substitute workspace files.",
    "If a required file cannot be read, keep the safety checks below and never claim that the reference was applied.",
  );
});

test("the quick check reaches the full review on risk and both review entrypoints retain both steps", () => {
  const skill = read("skills/efficiency/SKILL.md");
  const auditor = read("skills/efficiency/references/auditor.md");
  const quick = read("skills/efficiency/references/quick-ladder.md");
  const full = read("skills/efficiency/references/design-and-code-simplicity.md");
  const escalation = quick.split("\n").filter((line) => line.includes("(design-and-code-simplicity.md)"));
  assert.equal(escalation.length, 1, "the quick check must have a single conditional route to the full challenge");
  assertInstructions(skill,
    "Run the full bounded challenge only when the user explicitly requests a review, simplification or simplicity challenge, " +
    "or the ladder reveals material complexity risk.");
  assertInstructions(escalation[0].replace(/ \(such as [^()]+\)/, ""),
    "Only for an explicit review, simplification or simplicity challenge, or when you find material complexity risk, " +
    "read and run the [bounded challenge](design-and-code-simplicity.md) once.",
    "Otherwise skip it.");
  assertInstructions(full,
    "Only for explicit reviews, simplifications or simplicity challenges, or material complexity risk found by the ladder, " +
    "perform exactly one bounded simplicity challenge.");
  for (const guidance of [quick, full, skill]) {
    assert.doesNotMatch(guidance, /always (?:apply|run|read|load|perform).*?(?:challenge|full review|design-and-code-simplicity)/i);
  }
  assert.match(quick, /omit or delete.*reuse.*standard library.*installed dependency.*smallest local implementation/is);
  assert.match(quick, /\*\*KISS:\*\*.*trace depth.*hidden or mutable state/i);
  assertInstructions(quick,
    "- **DRY:** keep each piece of knowledge, rule, decision, and validation in one authoritative place.",
    "Distinguish a rule's authoritative definition from its enforcement: preserve necessary checks at each trust boundary even when their logic is similar.",
  );
  assert.doesNotMatch(quick, /## Bounded challenge|## Scope|### Test surface/);
  assert.match(full, /## Bounded challenge.*exactly one bounded simplicity challenge.*## Scope.*## Result/s);
  const comparison = full.split("### Compare one alternative")[1].split("## Scope")[0];
  assertInstructions(comparison,
    "Compare the current design with the smallest viable alternative.",
    "State the differences in observable behavior, risk, validation effort, locality, reader load and interface burden.",
    "Respect explicit output restrictions, including code-only replies.",
  );
  for (const reference of ["quick-ladder.md", "design-and-code-simplicity.md"]) {
    assert.ok(skill.includes(`(references/${reference})`));
    assert.ok(auditor.includes(`(${reference})`));
  }
});

test("conflicting writes require a safe design even when an older writer saves last", () => {
  const guidance = body(read("rules/response-simplicity.mdc"));
  const quick = read("skills/efficiency/references/quick-ladder.md");
  const full = read("skills/efficiency/references/design-and-code-simplicity.md");
  assertInstructions(guidance,
    "When writes can conflict, follow the ladder through the full comparison before answering.",
    "Read `skills/efficiency/references/design-and-code-simplicity.md` once for that risk, reusing any copy already loaded from this package.",
    "Reject silent data loss on any write path, including legacy clients.",
    "If the requirements conflict, explain the incompatibility and the smallest change needed for safety.",
  );
  // The host may expose only the always-applied rule. Check that paragraph on its own.
  const fallback = guidance.split(/\r?\n\r?\n/).find((part) => part.startsWith("Apply these safeguards"));
  assert.ok(fallback, "the rule needs conflict safeguards independent of reference access");
  assertInstructions(fallback,
    "Apply these safeguards for conflicting writes even if a design reference is unavailable.",
    "Check both write orders, especially a legacy client saving last without a base version.",
    "At the shared write boundary, make the conflict check and the resulting write one atomic operation for every client.",
    "Preserve both competing edits and make the conflict visible to the user.",
  );
  assertInstructions(quick.split("1. Omit or delete")[0],
    "Treat competing writes to shared state as material complexity risk before accepting any option.",
    "Resolve the link beside this file in the same plugin package.",
  );
  const challenge = full.split("## Bounded challenge")[1].split("## Scope")[0];
  assertInstructions(challenge,
    "Trace every writer, including old clients, retries and offline saves.",
    "Check both write orders, especially a legacy write after a newer versioned save.",
    "Identify which edits survive and how the user learns of a conflict.",
    "Enforce the conflict decision atomically at the shared write boundary.",
    "A client flag, a version check only for upgraded writers or a documented overwrite risk cannot guarantee safety.",
    "For a write without a known base, preserve both edits and surface the conflict, or require a change to the write contract.",
    "If unchanged blind overwrites are mandatory, state that preventing silent loss is impossible under that constraint.",
    "When asked for one check, choose the write order that would expose the unsafe fallback and specify the observable result.",
  );
});

test("speculative race and security guards require buy-in without a second copy", () => {
  const design = read("skills/efficiency/references/quick-ladder.md");
  const yagniEnd = design.indexOf("**KISS:**");
  const yagni = design.slice(design.indexOf("**YAGNI:**"), yagniEnd);
  assert.ok(yagniEnd > 0, "YAGNI must stay ahead of KISS");
  assert.match(yagni, /Before adding complexity for a speculative or vanishingly unlikely race, concurrency, or security edge case, explain the concrete failure mode, its likelihood, and the complexity cost to the user and get their buy-in/);
  assert.match(yagni, /Evidence-backed security, correctness, or data-loss risks, requirements the user stated, and existing protections need no extra buy-in/);
  assert.equal([...design.matchAll(/vanishingly unlikely/g)].length, 1);
  assert.doesNotMatch(read("skills/efficiency/references/design-and-code-simplicity.md"), /vanishingly unlikely|extra buy-in/);
  assert.doesNotMatch(read("skills/efficiency/references/auditor.md"), /vanishingly unlikely|extra buy-in/);
  assert.doesNotMatch(read("skills/efficiency/references/task-economy.md"), /vanishingly unlikely|extra buy-in/);
});

test("authorized test edits reach all four questions independently of design review", () => {
  assertInstructions(read("skills/efficiency/SKILL.md"),
    "- Before adding or changing tests, or when reviewing tests, apply the [test guidance](references/test-surface.md).",
    "Test edits alone do not trigger the full design challenge.",
  );
  const surface = read("skills/efficiency/references/test-surface.md");
  assertInstructions(surface,
    "Apply these checks to authorized test edits and reviews of tests.",
    "This guidance does not authorize creating, running, or deleting tests outside the approved scope.",
    "Before adding or changing a test, answer four questions.",
    "A missing answer means do not add that test yet:",
  );
  const questions = surface.split(/\r?\n/).filter((line) => /^\d+\. /.test(line));
  assert.equal(questions.length, 4);
  assert.match(questions[0], /observable behavior.*invariant.*contract/i);
  assert.match(questions[1], /credible regression/i);
  assert.match(questions[2], /existing coverage/i);
  assert.equal(questions[3],
    "4. Does it need a production seam (export, flag, wrapper, or injection hook) that no production caller needs? " +
    "If it does, move the test to the real boundary instead.");
  assert.doesNotMatch(surface, /\(design-and-code-simplicity\.md\)|\(quick-ladder\.md\)/);
  const design = read("skills/efficiency/references/design-and-code-simplicity.md");
  assertInstructions(design, "When editing or reviewing tests, apply the [test guidance](test-surface.md) once per task.");
  assert.doesNotMatch(design, /answer four questions|returns nothing or an empty or default value/);
});

test("test-surface cues catch assertions an empty or default return would satisfy", () => {
  const surface = read("skills/efficiency/references/test-surface.md");
  const lines = surface.split("\n");
  const cue = "- tests whose assertions still hold when the implementation under test returns nothing or an empty or default value";
  assert.equal(lines.filter((line) => line === "- assertion-free coverage probes").length, 1);
  assert.equal(lines.filter((line) => line === cue).length, 1);
  assert.equal([...surface.matchAll(/returns nothing or an empty or default value/g)].length, 1);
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
    assert.match(text, new RegExp(`The RTK 1\\.4\\.0 source still registers \`rtk hook ${host}\``));
    assert.match(text, /live registration on 1\.4\.0 remains unverified/);
    assert.doesNotMatch(text, /verified with RTK 1\.4\.0/);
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
  assert.match(read("skills/rtk-setup/references/codex.md"), /The v1\.4\.0 source still skips that rewrite/);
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
  assert.match(read("skills/rtk-setup/references/cursor.md"), /still holds in the v1\.4\.0 source/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /The v1\.4\.0 source still skips that rewrite/);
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

test("RTK 1.4.0 source notes stay scoped and do not claim a live re-verification", () => {
  const evidence = read("skills/efficiency/references/rtk-evidence.md");
  assert.match(evidence, /parse_failures/);
  assert.match(evidence, /rtk gain --failures/);
  assert.match(evidence, /project_path/);
  assert.match(evidence, /did not run `rtk gain`/);
  const lifecycle = read("skills/rtk-setup/references/lifecycle.md");
  assert.match(lifecycle, /\[RTK 1\.4\.0\]\(https:\/\/github\.com\/rtk-ai\/rtk\/releases\/tag\/v1\.4\.0\)/);
  assert.match(lifecycle, /leaves this helper's Homebrew, Cargo, and Winget commands unchanged/);
  assert.match(lifecycle, /Tracking schema 5/);
  assert.match(lifecycle, /guided agent and reviewed-pipeline menus/);
  assert.match(lifecycle, /were not executed here/);
  const integration = read("skills/rtk-setup/references/integration.md");
  assert.match(integration, /rtk init --opencode --uninstall/);
  assert.match(integration, /guided agent and reviewed-pipeline menus/);
  assert.match(integration, /RTK_TELEMETRY_DISABLED=1/);
  assert.match(integration, /consent_version = 2/);
  assert.match(integration, /\[telemetry\]/);
  assert.match(integration, /RTK can't confirm this command is allowed under the host's rules/);
  assert.match(integration, /was not executed here/);
  assert.match(read("skills/rtk-setup/references/cursor.md"), /bypasses RTK 1\.4\.0's interactive guided agent and pipeline menus/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /bypasses RTK 1\.4\.0's interactive guided agent and pipeline menus/);
  assert.match(read("skills/rtk-setup/references/codex.md"), /hooks\.json\.bak/);
  const filters = read("skills/rtk-filter-design/references/filter-format.md");
  assert.match(filters, /exclude_command/);
  assert.match(filters, /rtk pipeline status/);
  assert.match(filters, /does not load cleanly/);
  assert.match(filters, /JSON report written to/);
  assert.match(filters, /unclassified line\(s\)/);
  assert.match(filters, /rtk grep/);
  assert.match(filters, /were not executed here/);
  const auditor = read("skills/rtk-filter-design/references/auditor.md");
  assert.match(auditor, /exclude_command/);
  assert.match(auditor, /rtk pipeline status/);
  assert.match(auditor, /were not executed here/);
  const usage = read("docs/usage.md");
  assert.match(usage, /RTK 1\.4\.0/);
  assert.match(usage, /RTK_TELEMETRY_DISABLED=1/);
  assert.match(usage, /rtk gain --failures/);
  assert.match(read("CHANGELOG.md"), /Reconcile RTK instructions with stable 1\.4\.0/);
  for (const path of ["skills/rtk-setup/references/cursor.md", "skills/rtk-setup/references/codex.md", "skills/rtk-setup/references/integration.md", "skills/efficiency/references/rtk-evidence.md", "skills/rtk-filter-design/references/filter-format.md", "skills/rtk-filter-design/references/auditor.md"]) {
    assert.doesNotMatch(read(path), /verified with RTK 1\.4\.0/, path);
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

test("shared guidance preserves communication, language and change boundaries", () => {
  const guidance = body(read("rules/response-simplicity.mdc"));
  assert.doesNotMatch(guidance, /write the entire reply in the user's language/i);
  assertInstructions(guidance,
    "Write all explanatory prose in the user's language.",
    "Apply the language rules below to code and project files even when they appear inside a reply.",
    "Lead with the result.",
    "Write for readers with different levels of technical knowledge.",
    "Use plain, familiar terms and explain necessary jargon once at first use.",
    "Use one term per concept and make clear who does what.",
    "Do not restate the request, repeat conclusions or narrate obvious work.",
    "Give detail on request or when risk warrants it.",
    "Use structure when helpful.",
    "Do not force a fixed template.",
    "Explain what the result means for the user's goal when that is not obvious.",
    "Split sentences when combining ideas would be ambiguous.",
    "Include only details that improve understanding, correctness, decisions, actions, or verification.",
    "For useful next steps, give conditions first, name the owner and say whether each step is required or optional.",
    "Retain evidence, uncertainty, risks, blockers, approvals and validation status.",
    "Keep code, commands, paths, identifiers and error messages exact.",
    "If asked, shorten and simplify only the last answer.",
    "Keep facts and gaps.",
    "Add no analysis or claims.",
    "Prioritize goals and material risks.",
    "Meet all requirements.",
    "Run required checks.",
    "Skip low-value polish.",
    "Build only what is in scope now.",
    "Reuse project code, the standard library or installed dependencies.",
    "Preserve behavior, public interfaces and saved data formats unless the task changes them.",
    "For authorized work, read each match once per task in this plugin's `skills/efficiency/references/`.",
    "Apply silently unless asked for an assessment.",
    "Use English for rules, skills, commands, `AGENTS.md` and code, including comments and names.",
    "Keep domain terms, product copy and user-facing error messages in their original language.",
  );
});

test("global response guidance remains opt-in and identical to the Cursor rule", () => {
  const rule = read("rules/response-simplicity.mdc");
  const canonical = read("adapters/codex/skills/response-simplicity-setup/references/response-simplicity.md");
  assert.equal(parseFrontmatter(join(defaultRoot, "rules/response-simplicity.mdc")).alwaysApply, true);
  assert.equal(body(rule), canonical.trim());
  const setup = read("adapters/codex/skills/response-simplicity-setup/SKILL.md");
  for (const text of ["AGENTS.override.md", "AGENTS.md", "geldmacher-efficiency:response-simplicity:start", "geldmacher-efficiency:response-simplicity:end"]) assert.ok(setup.includes(text));
  // The always-applied guidance routes ordinary work to existing references that the skill also selects.
  const routes = [
    ["Fix failures or performance regressions", "debugging-feedback-economy.md"],
    ["Choose checks after a change", "verification-economy.md"],
    ["Repeat the same manual edit across many places", "repeatable-work-economy.md"],
    ["Before adding or changing tests", "test-surface.md"],
    ["New abstraction, layer or configuration", "quick-ladder.md"],
  ];
  const routed = rule.split(/\r?\n/).filter((line) => line.startsWith("- ") && line.includes(" → "));
  assert.deepEqual(routed.sort(), routes.map(([trigger, name]) => `- ${trigger} → \`skills/efficiency/references/${name}\``).sort());
  const skill = read("skills/efficiency/SKILL.md");
  for (const [, name] of routes) {
    assert.ok(skill.includes(`references/${name}`), `skill must also select ${name}`);
  }
  assert.match(setup, /show the exact diff and wait for explicit user approval/);
  assert.match(setup, /Removal deletes only the marked block/);
  assert.match(setup, /equivalent unmarked guidance already exists, stop/i);
  assert.match(setup, /start a new Codex task/i);
  assert.match(setup, /without its `Code changes` section/);
  assert.match(setup, /managed body has user changes/);
});

test("only the Codex setup uses the previous guidance for matching legacy inline blocks", () => {
  const adapter = "adapters/codex/skills/response-simplicity-setup";
  const name = "legacy-response-simplicity.txt";
  const legacy = read(`${adapter}/references/${name}`);
  assert.equal(createHash("sha256").update(legacy).digest("hex"),
    "87355d9bfde023aff325a1d84dfb245160740cc1ba40280e95a8bd6e69dd969d");
  assert.ok(read(`${adapter}/SKILL.md`).includes(`(references/${name})`));
  const current = read(`${adapter}/references/response-simplicity.md`);
  assert.ok(!current.includes(name));
  for (const text of [legacy, current]) assert.match(text, /^## Code changes$.*^## Language$/ms);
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
  assert.equal(scripts["check:targets"], "node scripts/build-plugin-targets.mjs --check");
  assert.equal(scripts["measure:context"], "npm run check:targets -- --context");
  assert.equal(scripts["release-check"], "npm run measure:context && npm run validate && npm run check:links && npm test");
  assert.match(read(".github/workflows/validate.yml"), /run: npm run release-check/);
});

test("project-cleanup stays a concise read-only router with boundaries and safety invariants", () => {
  const entrypoint = read("skills/project-cleanup/SKILL.md");
  const gitHygiene = read("skills/project-cleanup/references/git-and-local-hygiene.md");
  const repoHygiene = read("skills/project-cleanup/references/repo-content-hygiene.md");
  const reporting = read("skills/project-cleanup/references/reporting-and-state.md");

  assert.ok(body(entrypoint).split(/\s+/).length <= 400, "project-cleanup SKILL.md must stay a short router");
  for (const reference of ["git-and-local-hygiene", "repo-content-hygiene", "reporting-and-state"]) {
    assert.ok(entrypoint.includes(`(references/${reference}.md)`), `missing branch: ${reference}`);
  }
  assert.match(entrypoint, /strictly read-only/i);
  assert.match(entrypoint, /Weekly Cleaner-Bot mode.*Unconditionally read-only/i);
  assert.match(entrypoint, /explicit per-item user approval/i);
  assert.match(entrypoint, /dedicated cleanup branch.*dedicated cleanup pull request.*CI proof/is);

  // Hard taboos and stale-marker re-verification invariant
  for (const taboo of [/uncommitted or unsaved changes/i, /ignored files/i, /unpushed commits/i, /Open PRs or MRs/i, /protection list/i]) {
    assert.match(entrypoint, taboo);
    assert.match(reporting, taboo);
  }
  assert.match(reporting, /Stale-marker safety invariant/i);
  assert.match(reporting, /overrides the marker.*taboo-blocked.*refuses deletion/is);

  assert.match(gitHygiene, />= 21 days/);
  assert.match(gitHygiene, />= 14 days/);
  assert.match(gitHygiene, />= 50 MB/);
  assert.match(gitHygiene, /Avoid double-counting/i);
  assert.match(gitHygiene, /Remote deletion of merged or closed branches.*explicit per-item user approval/is);

  // Repository-content hygiene, DRY reuse of test-surface, and cross-skill handoffs
  assert.match(repoHygiene, /\(\.\.\/\.\.\/efficiency\/references\/test-surface\.md\)/);
  assert.doesNotMatch(repoHygiene, /answer four questions|returns nothing or an empty or default value/i);
  assert.match(repoHygiene, /dedicated cleanup branch.*dedicated cleanup pull request.*CI proof/is);
  assert.match(repoHygiene, /Factual contradictions/i);
  assert.match(repoHygiene, /Drifted verbatim or mirror duplicates/i);
  assert.match(repoHygiene, /\(\.\.\/\.\.\/context-optimization\/SKILL\.md\)/);
  assert.match(repoHygiene, /\(\.\.\/\.\.\/rtk-filter-design\/SKILL\.md\)/);
  assert.match(read("skills/context-optimization/SKILL.md"), /`project-cleanup`/);
  assert.match(read("skills/efficiency/SKILL.md"), /`project-cleanup`/);

  // Owner-split state, post-merge worktree+branch marker, protection expiry, and value proof
  assert.match(reporting, /internal\/cleanup\//);
  assert.match(reporting, /~\/\.config\/geldmacher-efficiency\/project-cleanup\//);
  assert.match(reporting, /<git-common-dir>\/cleanup-candidates\.json/);
  assert.match(reporting, /\.agents\/cleanup-ignore\.json/);
  assert.match(reporting, /"worktreePath"/);
  assert.match(reporting, /"branch"/);
  assert.match(reporting, /reviewAfter.*never auto-delete/is);
  assert.match(reporting, /Estimated reclaimable disk space/i);
  assert.match(reporting, /carried_over_from_last_week/);
  assert.match(reporting, /new_this_week/);
  assert.match(reporting, /resolved_since_last_week/);
  assert.match(reporting, /Baseline run \(no previous weekly snapshot available\)/);
  assert.match(reporting, /N protected items skipped/);
});

test("project-cleanup checks the candidate's files and commit and leases remote deletion", () => {
  const guide = read("skills/project-cleanup/references/git-and-local-hygiene.md");
  assert.match(guide, /git --no-optional-locks -C "\$worktree" status --porcelain=v1 -z --untracked-files=all --ignored --ignore-submodules=none/);
  assert.match(guide, /Block on local data .*\.env.*unknown value/);
  assert.match(guide, /Never rely on `git branch --merged` alone/i);
  assert.match(guide, /git rev-list --count "\$upstream_oid\.\.\$candidate_oid"/);
  assert.doesNotMatch(guide, /@\{u\}\.\.HEAD|glab mr list --state/);
  assert.match(guide, /gh pr list --state all --head "\$branch".*headRefOid/);
  assert.match(guide, /glab mr list --all --source-branch "\$branch" --output json/);
  assert.match(guide, /missing or deleted upstream, skip this count/);
  assert.match(guide, /Exit 1 requires an exact candidate commit match to the verified PR\/MR source head/);
  assert.match(guide, /squash or rebase merges compare the original head SHA/);
  assert.match(guide, /failed checks, mark the result `unverified` and the candidate `taboo-blocked`/);
  assert.deepEqual(guide.match(/git push [^`]+/g), [
    'git push --force-with-lease="refs/heads/$branch:$verified_oid" "$remote" ":refs/heads/$branch"',
  ]);
  assert.match(guide, /lease fails, stop and require a new review and approval/);
});
