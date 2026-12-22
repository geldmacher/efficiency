import { createHash } from "node:crypto";

export const PLUGIN_NAME = "geldmacher-efficiency";
export const EXPECTED_REPOSITORY = "geldmacher/efficiency";
export const RELEASE_HOSTS = Object.freeze(["cursor", "codex", "opencode"]);
export const PROVENANCE_SCHEMA = 2;
const PROVENANCE_HOSTS = Object.freeze({
  1: Object.freeze(["cursor", "codex"]),
  2: RELEASE_HOSTS,
});

export function provenanceHosts(provenance) {
  const hosts = PROVENANCE_HOSTS[provenance?.schema];
  if (!hosts) throw new Error(unsupportedProvenanceSchemaError(provenance?.schema));
  return hosts;
}

export function supportedProvenanceSchema(schema) {
  return Number.isInteger(schema) && Object.hasOwn(PROVENANCE_HOSTS, schema);
}

export function unsupportedProvenanceSchemaError(schema) {
  const label = Number.isInteger(schema) ? String(schema) : "unrecognized";
  return [
    `provenance.json schema ${label} is unsupported (supported schemas: 1, 2).`,
    "Use the Geldmacher Marketplace or the release installer in docs/installation.md.",
  ].join(" ");
}

export function publishedAssetNames(version, hosts = RELEASE_HOSTS) {
  return [...hosts.map((host) => assetName(host, version)), "RELEASE_NOTES.md", "provenance.json", "SHA256SUMS"];
}

export function releaseBundleNames(provenance) {
  if (!Array.isArray(provenance?.published_assets)) throw new Error("provenance published asset set is invalid");
  return [...provenance.published_assets];
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function contentSummary(entries) {
  const sorted = [...entries].sort((a, b) => {
    const left = a.relativePath.split("/");
    const right = b.relativePath.split("/");
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
      const order = left[i].localeCompare(right[i]);
      if (order) return order;
    }
    return left.length - right.length;
  });
  const digest = createHash("sha256");
  for (const entry of sorted) digest.update(`${entry.relativePath}\0${entry.mode.toString(8).padStart(3, "0")}\0${sha256(entry.bytes)}\n`);
  return { content_sha256: digest.digest("hex"), file_count: entries.length };
}

function canonicalValue(value) {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalValue(value[key])]));
  }
  return value;
}

export function canonicalJson(value) {
  return `${JSON.stringify(canonicalValue(value), null, 2)}\n`;
}

export function assetName(host, version) {
  return `${PLUGIN_NAME}-${host}-v${version}.zip`;
}

function receiptPayload(provenance) {
  const value = structuredClone(provenance);
  delete value.receipt_sha256;
  return value;
}

export function receiptForProvenance(provenance) {
  return sha256(canonicalJson(receiptPayload(provenance)));
}

export function exactKeys(value, expected, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
  const actual = Object.keys(value).sort();
  const wanted = [...expected].sort();
  if (actual.join("\n") !== wanted.join("\n")) throw new Error(`${label} fields differ: ${actual.join(", ")}`);
}

export function shaField(value, label, lengths = [64]) {
  if (!lengths.some((length) => new RegExp(`^[0-9a-f]{${length}}$`).test(value ?? ""))) throw new Error(`${label} must be a lowercase hexadecimal digest`);
}

export function validateProvenance(provenance) {
  if (!provenance || typeof provenance !== "object" || Array.isArray(provenance)) throw new Error("provenance.json must be an object");
  if (!supportedProvenanceSchema(provenance.schema)) throw new Error(unsupportedProvenanceSchemaError(provenance.schema));
  exactKeys(provenance, [
    "kind", "plugin", "published_assets", "receipt_sha256", "release_gate", "release_notes_sha256",
    "repository", "schema", "source", "tag", "targets", "version",
  ], "provenance.json");
  if (provenance.kind !== "github-release-provenance" || provenance.plugin !== PLUGIN_NAME) {
    throw new Error("provenance.json identity is invalid");
  }
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(provenance.version ?? "") || provenance.tag !== `v${provenance.version}`) {
    throw new Error("provenance.json version and tag are inconsistent");
  }
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(provenance.repository ?? "")) throw new Error("provenance.json repository is invalid");
  exactKeys(provenance.source, ["clean", "commit_sha", "tree_sha"], "provenance source");
  if (provenance.source.clean !== true) throw new Error("provenance source must be clean");
  shaField(provenance.source.commit_sha, "provenance commit", [40, 64]);
  shaField(provenance.source.tree_sha, "provenance tree", [40, 64]);
  exactKeys(provenance.release_gate, ["command", "result"], "provenance release gate");
  if (provenance.release_gate.command !== "npm run release-check" || provenance.release_gate.result !== "passed") {
    throw new Error("provenance release gate must record a passed npm run release-check");
  }
  shaField(provenance.release_notes_sha256, "release notes hash");
  shaField(provenance.receipt_sha256, "release receipt");
  const hosts = provenanceHosts(provenance);
  exactKeys(provenance.targets, hosts, "provenance targets");
  for (const host of hosts) {
    const target = provenance.targets[host];
    exactKeys(target, ["archive", "archive_sha256", "content_sha256", "file_count", "root_directory"], `${host} provenance target`);
    if (target.archive !== assetName(host, provenance.version) || target.root_directory !== PLUGIN_NAME) {
      throw new Error(`${host} provenance archive identity is invalid`);
    }
    shaField(target.archive_sha256, `${host} archive hash`);
    shaField(target.content_sha256, `${host} content hash`);
    if (!Number.isSafeInteger(target.file_count) || target.file_count < 1) throw new Error(`${host} file count is invalid`);
  }
  const expectedAssets = publishedAssetNames(provenance.version, hosts);
  if (!Array.isArray(provenance.published_assets) || provenance.published_assets.join("\n") !== expectedAssets.join("\n")) {
    throw new Error("provenance published asset set is invalid");
  }
}
