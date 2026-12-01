import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { defaultRoot } from "../scripts/validate-plugin.mjs";
import { RELEASE_HOSTS } from "../skills/install-new-release-from-repo/scripts/release-format.mjs";

const read = (path) => readFileSync(join(defaultRoot, path), "utf8");

function javascriptFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      if (entry === "node_modules" || entry === ".build") continue;
      files.push(...javascriptFiles(path));
    } else if (entry.endsWith(".mjs")) files.push(path);
  }
  return files;
}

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

test("install and deploy hints reload Grok Build on the cursor host path", () => {
  const installer = read("skills/install-new-release-from-repo/scripts/install-release.mjs");
  const deploy = read("scripts/local-plugin-deploy.mjs");
  assert.match(installer, /join\(home, "\.cursor", "plugins", "local", PLUGIN_NAME\)/);
  assert.match(installer, /Reload Grok Build, or run Developer: Reload Window, then confirm the skill in Customize/);
  assert.doesNotMatch(installer, /Reload Cursor/);
  assert.match(deploy, /reload Grok Build/);
  assert.doesNotMatch(deploy, /reload Cursor/);
  assert.match(read("skills/install-new-release-from-repo/SKILL.md"), /--host cursor/);
  assert.match(read("skills/install-new-release-from-repo/SKILL.md"), /not a release host/);
});

test("installation guide keeps the Cursor plugin layout for Grok Build desktop", () => {
  const guide = read("docs/installation.md");
  assert.match(guide, /Grok Build desktop, renamed from Cursor on 2026-11-30/);
  assert.match(guide, /~\/\.cursor\/plugins\/local\/geldmacher-efficiency/);
  assert.match(guide, /\.cursor-plugin\/plugin\.json/);
  assert.match(guide, /\$\{CURSOR_PLUGIN_ROOT\}/);
  assert.match(guide, /--host cursor/);
  assert.match(guide, /\/Applications\/Cursor\.app/);
  assert.match(guide, /\/Applications\/Grok Build\.app/);
  assert.match(guide, /~\/Applications\/Grok Build\.app/);
  assert.match(guide, /not a release host/);
  assert.doesNotMatch(guide, /\.grok-plugin/);
  assert.match(read("README.md"), /~\/\.cursor\/plugins\/local\/geldmacher-efficiency/);
});

test("known installers do not select a desktop app by bundle path", () => {
  for (const path of [
    "scripts/local-plugin-deploy.mjs",
    "skills/install-new-release-from-repo/scripts/install-release.mjs",
    "skills/install-new-release-from-repo/scripts/upgrade-from-schema1.mjs",
    "skills/rtk-setup/scripts/rtk-lifecycle.mjs",
  ]) {
    assert.doesNotMatch(read(path), /Cursor\.app|Grok Build\.app/, path);
  }
});

test("a desktop bundle check must accept Grok Build.app beside Cursor.app", () => {
  const files = ["scripts", "skills", ".agents"].flatMap((name) => javascriptFiles(join(defaultRoot, name)));
  const hits = files.filter((file) => /Cursor\.app|Grok Build\.app/.test(readFileSync(file, "utf8")));
  for (const file of hits) {
    const text = readFileSync(file, "utf8");
    assert.match(text, /\/Applications\/Cursor\.app/, file);
    assert.match(text, /\/Applications\/Grok Build\.app/, file);
    assert.match(text, /~\/Applications\/Grok Build\.app|["']Applications["'][\s\S]{0,80}["']Grok Build\.app["']/, file);
  }
});
