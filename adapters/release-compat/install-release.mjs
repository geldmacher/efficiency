// Compatibility entry point for released installers that still use this path.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { main } from "../../efficiency-install-release/scripts/install-release.mjs";
import { canonicalJson } from "../../efficiency-install-release/scripts/release-format.mjs";

export * from "../../efficiency-install-release/scripts/install-release.mjs";

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(canonicalJson(error.result ?? { status: "failed", error: error.message }));
    process.exitCode = 1;
  });
}
