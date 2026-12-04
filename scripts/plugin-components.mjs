
export const portableSkills = Object.freeze([
  "context-optimization",
  "efficiency",
  "rtk-filter-design",
  "rtk-setup",
  "rtk-update",
]);
// Cursor and OpenCode 2.1.2 omit these from automatic selection. Codex ignores the
// frontmatter flag, and the Agent Skills spec rejects it, so those bundles strip it.
export const userOnlySkills = Object.freeze([
  "rtk-update",
]);
export const codexAdapterSkill = "response-simplicity-setup";

export const openCodePortableSkills = portableSkills;
