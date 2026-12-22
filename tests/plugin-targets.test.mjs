import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import test from "node:test";
import { parse } from "yaml";
import { buildPluginTargets, validateBuiltTarget } from "../scripts/build-plugin-targets.mjs";
import { checkLinks } from "../scripts/check-links.mjs";
import { measureContext } from "../scripts/measure-context.mjs";
import { defaultRoot } from "../scripts/validate-plugin.mjs";

import { portableSkills } from "./helpers/plugin-surface.mjs";
import {
  openCodePortableSkills,
  userOnlySkills,
} from "../scripts/plugin-components.mjs";

function copyPluginSource(destination) {
  cpSync(defaultRoot, destination, {
    recursive: true,
    filter: (path) => ![".git", ".build", "node_modules"].includes(basename(path)),
  });
}

test("packages contain only runtime-needed documentation, manifest-referenced artwork and target schemas", () => {
  const temporary = mkdtempSync(join(tmpdir(), "efficiency-doc-boundary-"));
  try {
    const source = join(temporary, "source");
    copyPluginSource(source);
    writeFileSync(join(source, "docs", "future-guide.md"), "Additional documentation sentinel\n");
    const scripts = "skills/rtk-setup/scripts";
    const testPaths = ["lifecycle.test.mjs", "lifecycle.test.integration.mjs", "lifecycle.test.mjs.snap", "lifecycle.test.js.map"]
      .map((name) => join(scripts, name));
    for (const path of testPaths) writeFileSync(join(source, path), "throw new Error('test only');\n");
    const runtime = join(scripts, "lifecycle.test-helper.mjs");
    writeFileSync(join(source, runtime), "export {};\n");
    const built = buildPluginTargets(join(temporary, "targets"), source);
    for (const target of ["agent-plugins", "cursor", "codex", "opencode"]) {
      const snapshot = directorySnapshot(built[target].path);
      assert.deepEqual(Object.keys(snapshot).filter((path) => path.startsWith("docs/")).sort(), [
        "docs/installation.md",
      ]);
      assert.equal(Object.hasOwn(snapshot, "LICENSE"), true);
      for (const excluded of ["README.md", "CHANGELOG.md", "docs/usage.md", "docs/future-guide.md"]) {
        assert.equal(Object.hasOwn(snapshot, excluded), false, `${target} must exclude non-runtime file: ${excluded}`);
      }
      assert.deepEqual(
        Object.keys(snapshot).filter((path) => path.startsWith("assets/")),
        target === "cursor" || target === "codex" ? ["assets/logo.svg"] : [],
      );
      assert.equal(Object.keys(snapshot).some((path) => path.startsWith("schemas/")), target === "agent-plugins");
      assert.equal(Object.hasOwn(snapshot, "skills/efficiency-install-release/SKILL.md"), true);
      assert.equal(Object.hasOwn(snapshot, "skills/install-new-release-from-repo/SKILL.md"), false);
      assert.equal(Object.hasOwn(snapshot, "skills/install-new-release-from-repo/scripts/install-release.mjs"),
        target === "cursor" || target === "codex");
      assert.equal(Object.hasOwn(snapshot, ".cursor-plugin/marketplace.json"), false);
      assert.deepEqual(checkLinks(built[target].path), []);
      assert.deepEqual(snapshot[runtime], readFileSync(join(source, runtime)), target);
      for (const leaked of [...testPaths, "README.md", "CHANGELOG.md", "docs/usage.md"]) {
        assert.equal(Object.hasOwn(snapshot, leaked), false, `${target} must exclude ${leaked}`);
        const path = join(built[target].path, leaked);
        writeFileSync(path, "unexpected file\n");
        assert.throws(() => validateBuiltTarget(built[target].path, target, built.version), /leaked non-runtime file/);
        rmSync(path);
      }
    }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});

function directorySnapshot(directory, prefix = "", includeDirectories = false) {
  const snapshot = {};
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
    const relativePath = prefix ? join(prefix, entry.name) : entry.name;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (includeDirectories) snapshot[`${relativePath}/`] = null;
      Object.assign(snapshot, directorySnapshot(path, relativePath, includeDirectories));
    }
    else snapshot[relativePath] = readFileSync(path);
  }
  return snapshot;
}

function runtimeFiles(directory) {
  return Object.fromEntries(Object.entries(directorySnapshot(directory))
    .filter(([path]) => !/\.test\./.test(basename(path))));
}

test("deterministic allowlists isolate Agent Plugins, Cursor, and Codex bundles", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-test-"));
  try {
    const first = buildPluginTargets(join(output, "first"));
    const second = buildPluginTargets(join(output, "second"));
    for (const target of ["agent-plugins", "cursor", "codex", "opencode"]) {
      assert.equal(first[target].hash, second[target].hash);
      for (const asset of ["scripts/rtk-lifecycle.mjs", "references/lifecycle.md", "references/integration.md", "references/source-maintenance.md", "references/codex.md", "references/cursor.md"]) {
        assert.ok(existsSync(join(first[target].path, "skills/rtk-setup", asset)), `${target} missing RTK lifecycle asset: ${asset}`);
      }
      const root = first[target].path;
      assert.deepEqual(Object.keys(directorySnapshot(root)).filter((path) => basename(path) === "rtk-lifecycle.mjs"), [
        join("skills", "rtk-setup", "scripts", "rtk-lifecycle.mjs"),
      ], `${target} must retain one RTK lifecycle helper`);
      for (const skill of ["rtk-setup", "rtk-update"]) {
        const entrypoint = join(root, "skills", skill, "SKILL.md");
        const references = [...readFileSync(entrypoint, "utf8").matchAll(/\]\(([^)]+)\)/g)]
          .map(([, link]) => resolve(dirname(entrypoint), link));
        for (const reference of ["integration.md", "lifecycle.md"]) {
          assert.ok(references.includes(join(root, "skills/rtk-setup/references", reference)),
            `${target} ${skill} must reach the canonical ${reference}`);
        }
      }
      const lifecycle = join(root, "skills/rtk-setup/references/lifecycle.md");
      const helperLink = readFileSync(lifecycle, "utf8").match(/\]\(([^)]+rtk-lifecycle\.mjs)\)/);
      assert.ok(helperLink, `${target} lifecycle must link its helper`);
      assert.equal(resolve(dirname(lifecycle), helperLink[1]), join(root, "skills/rtk-setup/scripts/rtk-lifecycle.mjs"));
    }

    const portableManifest = JSON.parse(readFileSync(join(first["agent-plugins"].path, "plugin.json")));
    assert.equal(portableManifest.name, "geldmacher-efficiency");
    assert.equal(portableManifest.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
    assert.equal(existsSync(join(first["agent-plugins"].path, "schemas", "agent-plugins", "1.0.0", "plugin.schema.json")), true);
    assert.equal(JSON.parse(readFileSync(join(first.cursor.path, ".cursor-plugin", "plugin.json"))).name, "geldmacher-efficiency");
    const codexManifest = JSON.parse(readFileSync(join(first.codex.path, ".codex-plugin", "plugin.json")));
    assert.equal(codexManifest.name, "geldmacher-efficiency");
    assert.equal(codexManifest.skills, "./skills/");

    const withoutInvocationFlag = (snapshot) => ({
      ...snapshot,
      "SKILL.md": Buffer.from(String(snapshot["SKILL.md"]).replace(/^disable-model-invocation:\s*true\r?\n/m, "")),
    });
    for (const name of portableSkills) {
      assert.equal(existsSync(join(first["agent-plugins"].path, "skills", name, "SKILL.md")), true);
      assert.equal(existsSync(join(first.cursor.path, "skills", name, "SKILL.md")), true);
      assert.equal(existsSync(join(first.codex.path, "skills", name, "SKILL.md")), true);

      const portableSnapshot = directorySnapshot(join(first["agent-plugins"].path, "skills", name));
      const runtime = runtimeFiles(join(defaultRoot, "skills", name));
      assert.deepEqual(portableSnapshot, withoutInvocationFlag(runtime), `${name} differs from repository source`);
      const cursorSnapshot = directorySnapshot(join(first.cursor.path, "skills", name));
      const { "agents/openai.yaml": codexMetadata, ...codexSnapshot } = directorySnapshot(join(first.codex.path, "skills", name));
      assert.ok(codexMetadata, `${name} Codex display metadata is missing`);
      const flagged = (snapshot) => /^disable-model-invocation:\s*true$/m.test(String(snapshot["SKILL.md"]));
      assert.equal(flagged(portableSnapshot), false, `${name} Agent Plugins bundle must stay within the Agent Skills field set`);
      assert.equal(flagged(codexSnapshot), false, `${name} Codex bundle must not rely on a field Codex ignores`);
      assert.equal(flagged(cursorSnapshot), userOnlySkills.includes(name), name);
      assert.deepEqual(withoutInvocationFlag(cursorSnapshot), portableSnapshot,
        `${name} differs between Agent Plugins and Cursor`);
      assert.deepEqual(codexSnapshot, portableSnapshot, `${name} differs between Agent Plugins and Codex`);
      const openCodeSnapshot = directorySnapshot(join(first.opencode.path, "skills", name));
      assert.equal(flagged(openCodeSnapshot), userOnlySkills.includes(name), name);
      assert.deepEqual(withoutInvocationFlag(openCodeSnapshot), portableSnapshot, `${name} differs in OpenCode`);
    }

    assert.equal(existsSync(join(first.opencode.path, "skills", "install-new-release-from-repo")), false);
    assert.equal(existsSync(join(first.cursor.path, "commands")), false);
    assert.deepEqual(
      readdirSync(join(first.opencode.path, "commands")).sort(),
      openCodePortableSkills.map((name) => `${name}.md`).sort(),
    );
    const opencodeManifest = JSON.parse(readFileSync(join(first.opencode.path, ".opencode-plugin", "plugin.json"), "utf8"));
    assert.equal(opencodeManifest.opencodeCompatibility, "2.1.2");
    assert.equal(opencodeManifest.skills, "./skills/");
    const opencodeCommand = readFileSync(join(first.opencode.path, "commands", "efficiency.md"), "utf8");
    assert.match(opencodeCommand, /Load the `efficiency` skill/);
    assert.doesNotMatch(opencodeCommand, /opencode\/autoinvoke|disable-model-invocation|opencode\/slash/);
    assert.equal(existsSync(join(first.opencode.path, "CLAUDE.md")), false);
    assert.equal(existsSync(join(first.opencode.path, "AGENTS.md")), false);
    assert.equal(existsSync(join(first.opencode.path, "agents")), false);
    assert.equal(existsSync(join(first.opencode.path, "rules")), false);
    assert.equal(existsSync(join(first.opencode.path, "skills", "response-simplicity-setup")), false);
    for (const reference of ["human-communication.md", "change-communication.md", "quick-ladder.md", "test-surface.md",
      "design-and-code-simplicity.md", "debugging-feedback-economy.md", "verification-economy.md", "repeatable-work-economy.md"]) {
      for (const target of [first["agent-plugins"].path, first.cursor.path, first.codex.path, first.opencode.path]) {
        assert.equal(
          existsSync(join(target, "skills", "efficiency", "references", reference)),
          true,
          `${reference} missing from ${target}`,
        );
      }
    }
    assert.equal(existsSync(join(first["agent-plugins"].path, ".cursor-plugin")), false);
    assert.equal(existsSync(join(first["agent-plugins"].path, ".codex-plugin")), false);
    assert.equal(existsSync(join(first["agent-plugins"].path, "commands")), false);
    assert.equal(existsSync(join(first.cursor.path, "plugin.json")), false);
    assert.equal(existsSync(join(first.codex.path, "plugin.json")), false);
    assert.equal(existsSync(join(first.cursor.path, "skills", "response-simplicity-setup")), false);
    const adapter = "skills/response-simplicity-setup";
    const { "agents/openai.yaml": metadata, ...setup } = directorySnapshot(join(first.codex.path, adapter));
    assert.ok(metadata);
    assert.deepEqual(setup, runtimeFiles(join(defaultRoot, "adapters/codex", adapter)));
    assert.deepEqual(readdirSync(join(first.codex.path, ".codex-plugin")), ["plugin.json"]);
    assert.equal(existsSync(join(first.codex.path, "commands")), false);
    assert.equal(existsSync(join(first.cursor.path, "AGENTS.md")), false);
    assert.equal(existsSync(join(first["agent-plugins"].path, "AGENTS.md")), false);
    const responseGuidance = readFileSync(join(first.codex.path, "AGENTS.md"), "utf8");
    assert.ok(existsSync(join(first.codex.path, "skills/response-simplicity-setup/references/legacy-response-simplicity.txt")));
    assert.equal(responseGuidance, readFileSync(join(first.codex.path,
      "skills/response-simplicity-setup/references/response-simplicity.md"), "utf8"));
    const cursorRuleBody = readFileSync(join(first.cursor.path, "rules/response-simplicity.mdc"), "utf8")
      .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "").trim();
    assert.equal(responseGuidance.trim(), cursorRuleBody);

    for (const target of [first["agent-plugins"].path, first.cursor.path, first.codex.path, first.opencode.path]) {
      for (const developmentRoot of [".agents", ".build", ".cursor", ".git", "adapters", "node_modules", "tests"]) {
        assert.equal(existsSync(join(target, developmentRoot)), false, `${developmentRoot} leaked into ${target}`);
      }
    }
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("the installed rule and configured guidance lead to the same design files from outside the workspace", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "efficiency design paths-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const targets = buildPluginTargets(tmp);
  for (const [host, entry] of [["cursor", "rules/response-simplicity.mdc"], ["codex", "AGENTS.md"]]) {
    const root = targets[host].path;
    const guidance = readFileSync(join(root, entry), "utf8");
    const route = guidance.match(/^- New abstraction, layer or configuration → `([^`]+)`$/m);
    assert.ok(route, `${host} needs an actionable path for a configuration request`);
    const quick = resolve(root, route[1]);
    const references = join(root, "skills/efficiency/references");
    assert.equal(quick, join(references, "quick-ladder.md"));
    const ladder = readFileSync(quick, "utf8");
    const link = ladder.match(/\[bounded challenge\]\(([^)]+)\)/);
    assert.ok(link, `${host} must expose the conditional second step`);
    const full = resolve(dirname(quick), link[1]);
    assert.equal(full, join(references, "design-and-code-simplicity.md"));
    assert.match(readFileSync(full, "utf8"), /^## Bounded challenge$/m);
  }
});

test("context budget separates configured guidance, the quick check and a full review", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "efficiency-context-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const targets = buildPluginTargets(tmp);
  const rows = measureContext(targets);
  // Use the expected package inputs as the oracle. Two reported totals can omit the same file.
  function checkBudget(host, scenario, documents) {
    const label = `${host} ${scenario}`;
    const row = rows.find((item) => item.host === host && item.scenario === scenario);
    assert.ok(row, label);
    assert.deepEqual(row.documents, documents, label);
    const root = targets[host.startsWith("codex-") ? "codex" : host].path;
    const lengths = documents.map((file) => readFileSync(join(root, file), "utf8").length);
    assert.equal(row.characters, lengths.reduce((sum, length) => sum + length, 0), `${label} characters`);
    assert.equal(row.tokens, lengths.reduce((sum, length) => sum + Math.ceil(length / 4), 0), `${label} tokens`);
  }

  const quick = "skills/efficiency/references/quick-ladder.md";
  const full = "skills/efficiency/references/design-and-code-simplicity.md";
  const tests = "skills/efficiency/references/test-surface.md";
  const review = ["skills/efficiency/SKILL.md", "skills/efficiency/references/human-communication.md", quick, full, tests];
  for (const host of ["codex-default", "agent-plugins", "opencode"]) {
    checkBudget(host, "base", []);
    checkBudget(host, "reviewWithoutGuidance", review);
  }
  for (const [host, rule] of [["cursor", "rules/response-simplicity.mdc"], ["codex-configured", "AGENTS.md"]]) {
    checkBudget(host, "base", [rule]);
    checkBudget(host, "debugging", [rule, "skills/efficiency/references/debugging-feedback-economy.md"]);
    checkBudget(host, "verification", [rule, "skills/efficiency/references/verification-economy.md"]);
    checkBudget(host, "repeatedEdits", [rule, "skills/efficiency/references/repeatable-work-economy.md"]);
    checkBudget(host, "testChanges", [rule, tests]);
    checkBudget(host, "quickDesign", [rule, quick]);
    checkBudget(host, "quickDesignWithTests", [rule, quick, tests]);
    checkBudget(host, "designRisk", [rule, quick, full]);
    checkBudget(host, "review", [rule, ...review]);
  }
  for (const item of rows) assert.equal(new Set(item.documents).size, item.documents.length);
});

test("packaged text warns at 90%, fails above the cap and cannot silently omit a reference", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "efficiency-context-boundary-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const targets = buildPluginTargets(tmp);
  const limits = JSON.parse(readFileSync(join(defaultRoot, "scripts/context-limits.json"), "utf8"));
  limits.base = 100;
  for (const [characters, tokens, status] of [[356, 89, "OK"], [357, 90, "WARN"], [400, 100, "WARN"], [401, 101, "FAIL"]]) {
    writeFileSync(join(targets.cursor.path, "rules/response-simplicity.mdc"), "ü".repeat(characters));
    const base = measureContext(targets, limits).find((row) => row.host === "cursor" && row.scenario === "base");
    assert.deepEqual([base.characters, base.tokens, base.status], [characters, tokens, status]);
  }
  delete limits.debugging;
  assert.throws(() => measureContext(targets, limits), /Invalid context limit for debugging/);
  const file = join(targets.codex.path, "skills/efficiency/references/verification-economy.md");
  writeFileSync(file, " ");
  assert.throws(() => measureContext(targets), /Empty context document.*verification-economy/);
  rmSync(file);
  assert.throws(() => measureContext(targets), /ENOENT.*verification-economy/);
});

test("context CLI allows a warning at the limit and blocks release one token above it", (t) => {
  const source = mkdtempSync(join(tmpdir(), "efficiency-context-cli-"));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  copyPluginSource(source);
  symlinkSync(join(defaultRoot, "node_modules"), join(source, "node_modules"), "junction");

  const limitsPath = join(source, "scripts/context-limits.json");
  const limits = JSON.parse(readFileSync(limitsPath, "utf8"));
  const characters = readFileSync(join(source, "rules/response-simplicity.mdc"), "utf8").length;
  const tokens = Math.ceil(characters / 4);
  for (const [limit, status, exitCode] of [[tokens, "WARN", 0], [tokens - 1, "FAIL", 1]]) {
    writeFileSync(limitsPath, JSON.stringify({ ...limits, base: limit }));
    const result = spawnSync(process.execPath, ["scripts/build-plugin-targets.mjs", "--check", "--context"], {
      cwd: source, encoding: "utf8", timeout: 30000,
    });
    assert.ifError(result.error);
    const expected = `${status} | cursor | base | ${characters} | ${tokens} / ${limit} |`;
    assert.ok(result.stdout.includes(expected), result.stderr || result.stdout);
    assert.equal(result.status, exitCode, expected);
  }
});

test("built target validation rejects missing, changed or leaked Codex response guidance", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-guidance-test-"));
  try {
    const built = buildPluginTargets(join(output, "targets"));
    const guidance = join(built.codex.path, "AGENTS.md");
    const original = readFileSync(guidance);
    rmSync(guidance);
    assert.throws(() => validateBuiltTarget(built.codex.path, "codex", built.version), /regular root AGENTS.md/);
    mkdirSync(guidance);
    assert.throws(() => validateBuiltTarget(built.codex.path, "codex", built.version), /regular root AGENTS.md/);
    rmSync(guidance, { recursive: true });
    writeFileSync(guidance, "Unrelated always-on workflow\n");
    assert.throws(() => validateBuiltTarget(built.codex.path, "codex", built.version), /differs from canonical/);
    writeFileSync(guidance, original);
    assert.doesNotThrow(() => validateBuiltTarget(built.codex.path, "codex", built.version));
    for (const target of ["cursor", "agent-plugins", "opencode"]) {
      writeFileSync(join(built[target].path, "AGENTS.md"), original);
      assert.throws(() => validateBuiltTarget(built[target].path, target, built.version), /AGENTS.md/);
    }
  } finally { rmSync(output, { recursive: true, force: true }); }
});

test("target builder rejects broad repository and temporary roots before mutation", () => {
  const packagePath = join(defaultRoot, "package.json");
  const packageBefore = readFileSync(packagePath);
  assert.throws(() => buildPluginTargets(defaultRoot), /repository \.build\/plugins directory or a strict temporary-directory descendant/);
  assert.throws(() => buildPluginTargets(join(defaultRoot, ".git")), /repository \.build\/plugins directory or a strict temporary-directory descendant/);
  assert.throws(() => buildPluginTargets(join(defaultRoot, "scripts")), /repository \.build\/plugins directory or a strict temporary-directory descendant/);
  assert.throws(() => buildPluginTargets(tmpdir()), /repository \.build\/plugins directory or a strict temporary-directory descendant/);
  assert.deepEqual(readFileSync(packagePath), packageBefore);
  assert.equal(existsSync(join(defaultRoot, ".git")), true);
  assert.equal(existsSync(join(defaultRoot, "scripts", "build-plugin-targets.mjs")), true);
});

test("temporary source roots and their ancestors stay unchanged when rejected as output", () => {
  const work = mkdtempSync(join(tmpdir(), "efficiency-source-boundary-"));
  const source = join(work, "source");
  try {
    copyPluginSource(source);
    mkdirSync(join(source, ".git"));
    writeFileSync(join(source, ".git", "keep.txt"), "source sentinel\n");
    const before = directorySnapshot(work, "", true);
    for (const root of new Set([source, realpathSync(source)])) {
      for (const output of [root, join(root, ".git"), join(root, "scripts"), join(root, ".build", "plugins"), work]) {
        assert.throws(() => buildPluginTargets(output, root), /source|repository/);
        assert.deepEqual(directorySnapshot(work, "", true), before, `rejected output changed files: ${output}`);
      }
    }
    const built = buildPluginTargets(join(work, "targets"), source);
    assert.equal(built.cursor.files > 0, true);
  } finally { rmSync(work, { recursive: true, force: true }); }
});

test("target builder resets only owned plugin destinations", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-owned-"));
  const rootSentinel = join(output, "keep.txt");
  const adjacentSentinel = join(output, "cursor", "another-plugin", "keep.txt");
  try {
    writeFileSync(rootSentinel, "root sentinel\n");
    mkdirSync(join(output, "cursor", "another-plugin"), { recursive: true });
    writeFileSync(adjacentSentinel, "adjacent plugin sentinel\n");
    for (const target of ["agent-plugins", "cursor", "codex", "opencode"]) {
      const owned = join(output, target, "geldmacher-efficiency");
      mkdirSync(owned, { recursive: true });
      writeFileSync(join(owned, "stale.txt"), "stale\n");
    }

    const built = buildPluginTargets(output);
    assert.equal(readFileSync(rootSentinel, "utf8"), "root sentinel\n");
    assert.equal(readFileSync(adjacentSentinel, "utf8"), "adjacent plugin sentinel\n");
    for (const target of ["agent-plugins", "cursor", "codex", "opencode"]) {
      assert.equal(existsSync(join(built[target].path, "stale.txt")), false);
    }
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("target builder rejects intermediate symlinks without touching their referent", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-symlink-"));
  const referent = mkdtempSync(join(tmpdir(), "efficiency-target-referent-"));
  const sentinel = join(referent, "keep.txt");
  try {
    writeFileSync(sentinel, "referent sentinel\n");
    symlinkSync(referent, join(output, "linked"), "dir");
    symlinkSync(join(referent, "missing"), join(output, "dangling"), "dir");
    assert.throws(
      () => buildPluginTargets(join(output, "linked", "nested")),
      /symlink components|resolves outside the temporary directory/,
    );
    assert.throws(
      () => buildPluginTargets(join(output, "dangling", "nested")),
      /symlink components/,
    );
    assert.equal(readFileSync(sentinel, "utf8"), "referent sentinel\n");
    assert.equal(existsSync(join(referent, "nested")), false);
    assert.equal(existsSync(join(referent, "missing")), false);
  } finally {
    rmSync(output, { recursive: true, force: true });
    rmSync(referent, { recursive: true, force: true });
  }
});

test("built-target validation rejects host leaks and missing portable components", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-negative-"));
  try {
    const built = buildPluginTargets(output);
    const portable = built["agent-plugins"].path;
    mkdirSync(join(portable, "commands"));
    assert.throws(() => validateBuiltTarget(portable, "agent-plugins", built.version), /non-portable component/);
    rmSync(join(portable, "commands"), { recursive: true });
    rmSync(join(portable, "skills", "rtk-setup"), { recursive: true });
    assert.throws(() => validateBuiltTarget(portable, "agent-plugins", built.version), /skills drifted/);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("Codex labels public skills and Cursor rejects duplicate command aliases", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-skill-selection-"));
  try {
    const built = buildPluginTargets(output);
    const expected = {
      "context-optimization": "Context Optimization",
      "efficiency": "Efficiency",
      "rtk-filter-design": "RTK Filter Design",
      "rtk-setup": "RTK Setup",
      "rtk-update": "RTK Update",
      "response-simplicity-setup": "Response Simplicity Setup",
    };
    for (const [name, label] of Object.entries(expected)) {
      const metadata = `skills/${name}/agents/openai.yaml`;
      assert.deepEqual(parse(readFileSync(join(built.codex.path, metadata), "utf8")), { interface: { display_name: label } });
      assert.equal(existsSync(join(built.cursor.path, metadata)), false);
      assert.equal(existsSync(join(built.opencode.path, metadata)), false);
    }
    const commands = join(built.cursor.path, "commands");
    mkdirSync(commands);
    writeFileSync(join(commands, "efficiency.md"), "---\nname: efficiency\ndescription: Duplicate entry.\n---\n");
    assert.throws(() => validateBuiltTarget(built.cursor.path, "cursor", built.version), /without command aliases/);
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});

test("built-target validation rejects broken bundle-local documentation links", () => {
  const output = mkdtempSync(join(tmpdir(), "efficiency-target-links-"));
  try {
    const built = buildPluginTargets(output);
    rmSync(join(built.cursor.path, "docs", "installation.md"));
    assert.throws(
      () => validateBuiltTarget(built.cursor.path, "cursor", built.version),
      /Markdown links are invalid.*missing link target/s,
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
});
