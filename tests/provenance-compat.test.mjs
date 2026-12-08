import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { fixtureRelease, rewriteEvidence } from "./helpers/release-install-fixture.mjs";
import { downloadLatest, materializeSchema1View, verifyRelease } from "../skills/efficiency-install-release/scripts/install-release.mjs";
import { assetName, buildSchema1Artifact, canonicalJson, receiptForProvenance, SCHEMA1_PROVENANCE_NAME, sha256 } from "../skills/efficiency-install-release/scripts/release-format.mjs";

const root = join(dirname(new URL(import.meta.url).pathname), "..");
const upgradeScript = join(root, "skills/efficiency-install-release/scripts/upgrade-from-schema1.mjs");
const scriptDirectory = join(root, "skills/efficiency-install-release/scripts");

function workspace(t) {
  const path = mkdtempSync(join(tmpdir(), "efficiency-provenance-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

function currentScripts() {
  return Object.fromEntries(readdirSync(scriptDirectory).filter((name) => name.endsWith(".mjs")).map((name) => [
    `skills/efficiency-install-release/scripts/${name}`,
    readFileSync(join(scriptDirectory, name)),
  ]));
}

function attachSchema1(directory) {
  const provenance = JSON.parse(readFileSync(join(directory, "provenance.json"), "utf8"));
  const artifact = buildSchema1Artifact(provenance, readFileSync(join(directory, "RELEASE_NOTES.md"), "utf8"));
  writeFileSync(join(directory, "RELEASE_NOTES.md"), artifact.notes);
  writeFileSync(join(directory, SCHEMA1_PROVENANCE_NAME), artifact.bytes);
  provenance.release_notes_sha256 = sha256(artifact.notes);
  provenance.receipt_sha256 = receiptForProvenance(provenance);
  writeFileSync(join(directory, "provenance.json"), canonicalJson(provenance));
  const names = readdirSync(directory).filter((name) => name !== "SHA256SUMS").sort();
  writeFileSync(join(directory, "SHA256SUMS"), names.map((name) => `${sha256(readFileSync(join(directory, name)))}  ${name}\n`).join(""));
  return JSON.parse(readFileSync(join(directory, "provenance.json"), "utf8"));
}

function asUnknownSchema(directory, schema = 99) {
  const original = readFileSync(join(directory, "provenance.json"));
  writeFileSync(join(directory, "provenance.schema2.json"), original);
  const provenance = JSON.parse(original.toString("utf8"));
  provenance.schema = schema;
  provenance.receipt_sha256 = receiptForProvenance(provenance);
  writeFileSync(join(directory, "provenance.json"), canonicalJson(provenance));
  const names = readdirSync(directory).filter((name) => name !== "SHA256SUMS").sort();
  writeFileSync(join(directory, "SHA256SUMS"), names.map((name) => `${sha256(readFileSync(join(directory, name)))}  ${name}\n`).join(""));
}

async function loadTagInstaller(t, tag) {
  const dir = mkdtempSync(join(tmpdir(), `efficiency-${tag}-`));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const files = tag === "v3.6.0"
    ? ["codex-install.mjs", "install-release.mjs", "release-archive.mjs", "release-format.mjs"]
    : ["codex-install.mjs", "install-release.mjs", "opencode-config.mjs", "release-archive.mjs", "release-format.mjs"];
  for (const file of files) writeFileSync(join(dir, file), execFileSync("git", ["show", `${tag}:skills/install-new-release-from-repo/scripts/${file}`]));
  return import(pathToFileURL(join(dir, "install-release.mjs")).href);
}

test("schema 1 updater rejects a schema 2 release and accepts the bound schema 1 view", async (t) => {
  const temp = workspace(t);
  const fixture = fixtureRelease(join(temp, "source"));
  const historical = await loadTagInstaller(t, "v3.6.0");
  const fielded = await loadTagInstaller(t, "v4.0.3");
  assert.throws(() => historical.verifyRelease(fixture.directory, "cursor"), /provenance\.json identity is invalid/);
  const schema2 = attachSchema1(fixture.directory);
  assert.equal(schema2.schema, 2);
  assert.equal(schema2.published_assets.includes(SCHEMA1_PROVENANCE_NAME), false);
  assert.throws(() => historical.verifyRelease(fixture.directory, "cursor"), /provenance\.json identity is invalid/);
  for (const host of ["cursor", "codex", "opencode"]) {
    assert.equal(fielded.verifyRelease(fixture.directory, host).provenance.targets[host].archive_sha256, schema2.targets[host].archive_sha256);
    assert.equal(verifyRelease(fixture.directory, host).provenance.version, "3.2.1");
  }
  const view = join(temp, "schema1-view");
  materializeSchema1View(fixture.directory, "cursor", view);
  const verified = historical.verifyRelease(view, "cursor");
  assert.equal(verified.provenance.schema, 1);
  assert.equal(verified.provenance.targets.cursor.archive_sha256, schema2.targets.cursor.archive_sha256);
  assert.equal(verified.provenance.targets.cursor.content_sha256, schema2.targets.cursor.content_sha256);
  assert.equal(verified.provenance.targets.cursor.file_count, schema2.targets.cursor.file_count);
  const home = join(temp, "home");
  mkdirSync(home);
  const installed = historical.installRelease(verified, { home });
  assert.equal(installed.status, "installed");
  assert.equal(JSON.parse(readFileSync(join(installed.destination, ".cursor-plugin/plugin.json"), "utf8")).version, "3.2.1");
  assert.throws(() => materializeSchema1View(fixture.directory, "opencode", join(temp, "opencode-view")), /no OpenCode target/);
});

test("a tampered schema 1 artifact fails before installation", (t) => {
  const temp = workspace(t);
  const fixture = fixtureRelease(join(temp, "source"));
  attachSchema1(fixture.directory);
  const artifact = Buffer.from(readFileSync(join(fixture.directory, SCHEMA1_PROVENANCE_NAME)));
  artifact[30] = artifact[30] === 0x61 ? 0x62 : 0x61;
  writeFileSync(join(fixture.directory, SCHEMA1_PROVENANCE_NAME), artifact);
  const sums = readFileSync(join(fixture.directory, "SHA256SUMS"), "utf8").replace(
    new RegExp(`^[0-9a-f]{64}  ${SCHEMA1_PROVENANCE_NAME}$`, "m"),
    `${sha256(readFileSync(join(fixture.directory, SCHEMA1_PROVENANCE_NAME)))}  ${SCHEMA1_PROVENANCE_NAME}`,
  );
  writeFileSync(join(fixture.directory, "SHA256SUMS"), sums);
  assert.throws(() => verifyRelease(fixture.directory, "cursor"), /schema-1 provenance commitment does not match/);
});

test("the v4.3.0 installer can update to a bundle with the renamed skill", async (t) => {
  const temp = workspace(t);
  const previous = fixtureRelease(join(temp, "previous"), "4.3.0");
  const next = fixtureRelease(join(temp, "next"), "5.0.0", { full: true });
  const historical = await loadTagInstaller(t, "v4.3.0");
  const home = join(temp, "home");
  mkdirSync(home);
  historical.installRelease(historical.verifyRelease(previous.directory, "cursor"), { home });
  const verified = historical.verifyRelease(next.directory, "cursor");
  const installed = historical.installRelease(verified, { home });
  const compatibilityEntry = join(installed.destination, "skills/install-new-release-from-repo/scripts/install-release.mjs");
  const compatibility = await import(pathToFileURL(compatibilityEntry).href);
  assert.equal(compatibility.verifyRelease(next.directory, "cursor").provenance.version, "5.0.0");
  assert.match(execFileSync(process.execPath, [compatibilityEntry, "--help"], { encoding: "utf8" }), /Usage: node install-release.mjs/);
  assert.match(readFileSync(join(installed.destination, "skills/efficiency-install-release/SKILL.md"), "utf8"), /^name: efficiency-install-release$/m);
});

test("unsupported provenance and its archive verifier are rejected before preview or apply", (t) => {
  const temp = workspace(t);
  const fixture = fixtureRelease(join(temp, "source"), "6.1.0", {
    extraFiles: {
      "skills/efficiency-install-release/scripts/install-release.mjs": 'throw new Error("archive module was loaded");',
    },
  });
  const sha256FromAnchor = fixture.provenance.targets.cursor.archive_sha256;
  asUnknownSchema(fixture.directory);
  const home = join(temp, "home");
  mkdirSync(home);
  for (const [script, flags] of [
    [join(scriptDirectory, "install-release.mjs"), ["--dry-run"]],
    [join(scriptDirectory, "install-release.mjs"), ["--archive-sha256", sha256FromAnchor, "--confirm-local-source"]],
    [upgradeScript, []],
  ]) {
    const result = spawnSync(process.execPath, [
      script, "--host", "cursor", "--home", home, "--release-dir", fixture.directory, ...flags,
    ], { encoding: "utf8" });
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, /schema 99 is not supported/);
    assert.match(result.stderr, /Nothing was installed or executed/);
    assert.doesNotMatch(result.stderr, /archive module was loaded/);
    assert.deepEqual(readdirSync(home), []);
  }
});

test("the bridge updates a real schema 1 installation without executing the downloaded installer", async (t) => {
  const temp = workspace(t);
  const oldRelease = fixtureRelease(join(temp, "old"), "3.6.0");
  attachSchema1(oldRelease.directory);
  const view = join(temp, "schema1-view");
  materializeSchema1View(oldRelease.directory, "cursor", view);
  const historical = await loadTagInstaller(t, "v3.6.0");
  const home = join(temp, "home");
  mkdirSync(home);
  const previous = historical.installRelease(historical.verifyRelease(view, "cursor"), { home });
  const manifestPath = join(previous.destination, ".cursor-plugin/plugin.json");
  const fixture = fixtureRelease(join(temp, "source"), "6.1.0", {
    extraFiles: {
      ...currentScripts(),
      "skills/efficiency-install-release/scripts/install-release.mjs": 'throw new Error("archive module was loaded");',
    },
  });
  const preview = spawnSync(process.execPath, [
    upgradeScript, "--host", "cursor", "--release-dir", fixture.directory, "--home", home,
  ], { encoding: "utf8" });
  assert.equal(preview.status, 0, preview.stderr);
  const report = JSON.parse(preview.stdout);
  assert.equal(report.status, "preview");
  assert.equal(report.previous_version, "3.6.0");
  assert.equal(JSON.parse(readFileSync(manifestPath, "utf8")).version, "3.6.0");
  const applied = spawnSync(process.execPath, [
    upgradeScript, "--host", "cursor", "--release-dir", fixture.directory, "--home", home, "--apply",
    "--archive-sha256", report.archive_sha256, "--confirm-local-source",
  ], { encoding: "utf8" });
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(JSON.parse(applied.stdout).status, "installed");
  assert.equal(JSON.parse(readFileSync(manifestPath, "utf8")).version, "6.1.0");

  attachSchema1(fixture.directory);
  const committed = verifyRelease(fixture.directory, "cursor");
  assert.equal(committed.provenance.schema, 2);
  const broken = Buffer.from(readFileSync(join(fixture.directory, SCHEMA1_PROVENANCE_NAME)).toString("utf8").replace("geldmacher-efficiency", "geldmacher-efficiency-tampered"));
  writeFileSync(join(fixture.directory, SCHEMA1_PROVENANCE_NAME), broken);
  const sums = readFileSync(join(fixture.directory, "SHA256SUMS"), "utf8").replace(
    new RegExp(`^[0-9a-f]{64}  ${SCHEMA1_PROVENANCE_NAME}$`, "m"),
    `${sha256(broken)}  ${SCHEMA1_PROVENANCE_NAME}`,
  );
  writeFileSync(join(fixture.directory, "SHA256SUMS"), sums);
  const rejected = spawnSync(process.execPath, [
    upgradeScript, "--host", "cursor", "--release-dir", fixture.directory, "--home", home,
  ], { encoding: "utf8" });
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /schema-1 provenance commitment does not match/);
});

test("latest download keeps the historical three-file set and also fetches a published schema 1 artifact", async (t) => {
  const temp = workspace(t);
  const fixture = fixtureRelease(join(temp, "source"));
  const version = "3.2.1";
  const prefix = `https://github.com/geldmacher/efficiency/releases/download/v${version}/`;
  const required = [assetName("cursor", version), "SHA256SUMS", "provenance.json"];
  const fetcherFor = (names) => {
    const metadata = {
      tag_name: `v${version}`, draft: false, prerelease: false,
      assets: names.map((name) => ({ name, browser_download_url: prefix + name })),
    };
    return async (url) => new Response(url.endsWith("/latest") ? JSON.stringify(metadata) : readFileSync(join(fixture.directory, url.slice(prefix.length))));
  };
  const historical = await loadTagInstaller(t, "v3.6.0");
  const historicalDir = join(temp, "historical");
  mkdirSync(historicalDir);
  await assert.rejects(historical.downloadLatest(historicalDir, "cursor", fetcherFor(required)), /provenance\.json identity is invalid/);

  attachSchema1(fixture.directory);
  const optional = [...required, "RELEASE_NOTES.md", SCHEMA1_PROVENANCE_NAME];
  const directory = join(temp, "current");
  mkdirSync(directory);
  const urls = [];
  const fetcher = fetcherFor(optional);
  const wrapped = async (url, ...rest) => {
    urls.push(url);
    return fetcher(url, ...rest);
  };
  const downloaded = await downloadLatest(directory, "cursor", wrapped);
  assert.equal(downloaded.provenance.schema, 2);
  assert.equal(urls.filter((url) => url.endsWith("/latest")).length, 1);
  assert.ok(urls.some((url) => url.endsWith(`/${SCHEMA1_PROVENANCE_NAME}`)));
  assert.deepEqual(readdirSync(directory).sort(), [...optional].sort());

});
