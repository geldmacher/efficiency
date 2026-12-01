import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { defaultRoot } from "../scripts/validate-plugin.mjs";
import { RELEASE_HOSTS } from "../skills/install-new-release-from-repo/scripts/release-format.mjs";

const read = (path) => readFileSync(join(defaultRoot, path), "utf8");

test("release hosts stay cursor, codex, and opencode", () => {
  assert.deepEqual([...RELEASE_HOSTS], ["cursor", "codex", "opencode"]);
});

test("shared manifests name Grok Build and keep the cursor keyword", () => {
  const portable = JSON.parse(read("plugin.json"));
  const cursor = JSON.parse(read(".cursor-plugin/plugin.json"));
  const codex = JSON.parse(read(".codex-plugin/plugin.json"));
  const opencode = JSON.parse(read("targets/opencode/.opencode-plugin/plugin.json"));
  for (const manifest of [portable, cursor, codex]) {
    assert.match(manifest.description, /Grok Build \(formerly Cursor\) and Codex/);
    assert.ok(manifest.keywords.includes("cursor"));
    assert.ok(manifest.keywords.includes("grok-build"));
  }
  assert.deepEqual(cursor.keywords, portable.keywords);
  assert.deepEqual(codex.keywords, portable.keywords);
  assert.match(opencode.description, /OpenCode 2\.1\.2/);
  assert.ok(opencode.keywords.includes("cursor"));
  assert.ok(opencode.keywords.includes("grok-build"));
  assert.ok(opencode.keywords.includes("opencode"));
});

test("installation guide keeps the Cursor plugin layout for Grok Build desktop", () => {
  const guide = read("docs/installation.md");
  assert.match(guide, /Grok Build desktop, renamed from Cursor on 2026-11-30/);
  assert.match(guide, /~\/\.cursor\/plugins\/local\/geldmacher-efficiency/);
  assert.match(guide, /\.cursor-plugin\/plugin\.json/);
  assert.match(guide, /\$\{CURSOR_PLUGIN_ROOT\}/);
  assert.match(guide, /--host cursor/);
  assert.match(guide, /not a release host/);
  assert.doesNotMatch(guide, /\.grok-plugin/);
  assert.match(read("README.md"), /~\/\.cursor\/plugins\/local\/geldmacher-efficiency/);
});
