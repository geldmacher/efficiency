#!/usr/bin/env node
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { main as runInstaller } from "./install-release.mjs";
import { canonicalJson } from "./release-format.mjs";

async function main(args) {
  if (args.includes("--help")) {
    process.stdout.write(
      "Usage: node upgrade-from-schema1.mjs --host HOST (--download-dir NEW_DIR | --release-dir DIR)\n"
      + "Preview is the default. Apply with --release-dir DIR --apply --archive-sha256 SHA256.\n"
      + "For Grok Build, add --confirm-local-source after checking Customize for an active Marketplace copy.\n",
    );
    return;
  }
  const apply = args.includes("--apply");
  const download = args.includes("--download-dir");
  if (apply && download) throw new Error("Preview the download before applying the upgrade");
  const installerArgs = args.filter((arg) => arg !== "--apply");
  if (!apply && !download && !installerArgs.includes("--dry-run")) installerArgs.push("--dry-run");
  await runInstaller(installerArgs, { previewDownloadedRelease: true });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(canonicalJson(error.result ?? { status: "failed", error: error.message }));
    process.exitCode = 1;
  });
}
