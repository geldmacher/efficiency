import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { fixtureRelease } from "./helpers/release-install-fixture.mjs";
import { downloadLatest, installRelease, verifyRelease } from "../skills/efficiency-install-release/scripts/install-release.mjs";
import { assetName, canonicalJson, receiptForProvenance, SCHEMA1_PROVENANCE_NAME, sha256 } from "../skills/efficiency-install-release/scripts/release-format.mjs";

const root = join(dirname(new URL(import.meta.url).pathname), "..");
const scriptDirectory = join(root, "skills/efficiency-install-release/scripts");

function workspace(t) {
  const path = mkdtempSync(join(tmpdir(), "efficiency-provenance-"));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

function attachSchema1(directory) {
  const provenance = JSON.parse(readFileSync(join(directory, "provenance.json"), "utf8"));
  // Reconstruct a published sidecar in the test only. New releases have no bridge.
  const notes = readFileSync(join(directory, "RELEASE_NOTES.md"), "utf8");
  const old = structuredClone(provenance);
  old.schema = 1;
  delete old.targets.opencode;
  old.published_assets = old.published_assets.filter((name) => !name.includes("-opencode-"));
  old.receipt_sha256 = receiptForProvenance(old);
  const bytes = canonicalJson(old);
  const artifact = { bytes, notes: notes + "schema-1 provenance sha256: " + sha256(bytes) + "\n" };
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

test("schema 1 readers reject new releases while schema 2 readers retain valid old evidence", async (t) => {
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

test("a missing checksummed historical sidecar fails closed", (t) => {
  const { directory } = fixtureRelease(join(workspace(t), "source"));
  attachSchema1(directory);
  rmSync(join(directory, SCHEMA1_PROVENANCE_NAME));
  assert.throws(() => verifyRelease(directory, "codex"), /provenance\.schema1\.json/);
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
  const current = join(installed.destination, "skills/efficiency-install-release/scripts/install-release.mjs");
  assert.match(execFileSync(process.execPath, [current, "--help"], { encoding: "utf8" }), /Usage: node install-release.mjs/);
  assert.ok(!readdirSync(join(installed.destination, "skills")).includes("install-new-release-from-repo"));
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

test("recover a three-file v4.0.3 install using only the verified original release before updating", async (t) => {
  const temp = workspace(t);
  const old = await loadTagInstaller(t, "v4.0.3");
  const { directory } = fixtureRelease(join(temp, "stock"), "6.2.3");
  attachSchema1(directory);
  const prefix = "https://github.com/geldmacher/efficiency/releases/download/v6.2.3/";
  const metadata = {
    tag_name: "v6.2.3", draft: false, prerelease: false,
    assets: readdirSync(directory).map((name) => ({ name, browser_download_url: prefix + name })),
  };
  const fetcher = async (url) => new Response(url.endsWith("/latest") ? JSON.stringify(metadata)
    : readFileSync(join(directory, url.slice(prefix.length))));
  const home = join(temp, "home");
  const download = join(temp, "download");
  mkdirSync(home);
  mkdirSync(download);
  const previous = await old.downloadLatest(download, "cursor", fetcher);
  const { destination } = old.installRelease(previous, { home });
  const retained = join(dirname(destination), ".geldmacher-efficiency.release");
  const original = [previous.archive, "SHA256SUMS", "provenance.json"].sort();
  assert.deepEqual(readdirSync(retained).sort(), original);
  const next = verifyRelease(fixtureRelease(join(temp, "update"), "6.2.4").directory, "cursor");
  const preview = { home, dryRun: true };
  const apply = (release, extra = {}) => installRelease(release, {
    home, confirmLocalSource: true, archiveSha256: release.provenance.targets.cursor.archive_sha256, ...extra,
  });
  assert.throws(() => installRelease(next, preview), /Incomplete retained evidence.*reapply.*6\.2\.3/);
  assert.throws(() => apply(next, { replaceExisting: true }), /Incomplete retained evidence/);
  const full = verifyRelease(directory, "cursor");
  assert.deepEqual(installRelease(full, preview).evidence_to_restore, ["RELEASE_NOTES.md", SCHEMA1_PROVENANCE_NAME]);
  assert.deepEqual(readdirSync(retained).sort(), original);
  const receipt = join(retained, "provenance.json");
  const bytes = readFileSync(receipt);
  writeFileSync(receipt, "changed");
  assert.throws(() => apply(full), /Retained provenance.json differs/);
  assert.equal(readFileSync(receipt, "utf8"), "changed");
  assert.deepEqual(readdirSync(retained).sort(), original);
  writeFileSync(receipt, bytes);
  assert.equal(apply(full).no_op, false);
  for (const name of original) assert.deepEqual(readFileSync(join(retained, name)), readFileSync(join(download, name)));
  assert.equal(verifyRelease(retained, "cursor").provenance.version, "6.2.3");
  assert.equal(apply(full).no_op, true);
  assert.equal(installRelease(next, preview).replacement_requires_approval, null);
  assert.equal(apply(next).version, "6.2.4");
  assert.match(installRelease(full, preview).replacement_requires_approval, /newer/);
  assert.equal(apply(full, { replaceExisting: true }).version, "6.2.3");
  assert.equal(apply(next).version, "6.2.4");
});
