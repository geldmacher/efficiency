// Local deployments and the packaged installer share one OpenCode ownership policy.
export {
  OPENCODE_COMPATIBILITY,
  applyOpenCodeChanges,
  assertStandardOpenCodeConfig,
  commandSourcesFromEntries,
  commandSourcesFromPackage,
  expandOpenCodePath,
  openCodeCommand,
  openCodePaths,
  openCodeSkillRegistered,
  openCodeSkillsPath,
  parseOpenCodeJsonc,
  planOpenCodeChanges,
  rollbackOpenCodeChanges,
  uninstallOpenCodeDeployment,
  updateOpenCodeDocument,
} from "../../skills/efficiency-install-release/scripts/opencode-config.mjs";
