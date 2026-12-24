---
name: project-cleanup
description: Audit local workspace leftovers and repository hygiene in read-only mode by default — redundant Git worktrees, merged or closed local and remote branches (including squash merges), stale open PRs or MRs, old logs, non-Git disk hogs, stale tests, obsolete or broken agent artifacts, and cross-host instruction contradictions. Supports weekly Cleaner-Bot audits, post-merge candidate marking, and explicitly approved cleanup.
---

# Project Cleanup

Read [human communication](../efficiency/references/human-communication.md) once per task before replying, unless it is already loaded.

## Boundaries

- Use `project-cleanup` for workspace leftovers, Git/forge branch and worktree hygiene, stale open PR/MR triage, stale tests, obsolete or broken agent artifacts, cross-host instruction contradictions or drifted mirrors, post-merge marking, protection lists, and weekly Cleaner-Bot audits.
- Keep general code or design simplicity reviews in `efficiency`.
- Hand off active instruction restructuring, consolidation, skill-description tuning, or context-budget work to [context-optimization](../context-optimization/SKILL.md).
- Report dead project RTK filters referencing removed commands and hand off edits to [rtk-filter-design](../rtk-filter-design/SKILL.md).

## Safety contract

1. **Read-only default:** Weekly Cleaner-Bot runs and initial on-demand single-repository runs are strictly read-only. Make zero target repository, Git, or filesystem edits during discovery and reporting; weekly snapshots write only to runner-owned state outside target repositories.
2. **Weekly Cleaner-Bot mode:** Unconditionally read-only across all target repositories — never delete items or open pull requests autonomously.
3. **Hard taboos (Tier 0 — never auto-deleted or auto-closed):** worktrees with uncommitted or unsaved changes (staged, unstaged, untracked, dirty submodules, or active merge/rebase/cherry-pick/bisect), branches with unpushed commits or unverified merge status, open PRs or MRs (`triage-only`), default/protected/release branches, and protection-list entries. Block worktree removal unless all ignored files can demonstrably be regenerated. Fresh live Tier 0 re-verification before deletion always overrides stale post-merge markers.
4. **Explicit on-demand approval:** Delete clean redundant worktrees, merged/closed local branches, old logs, standalone non-Git disk hogs, or merged/closed remote branches only after explicit per-item user approval and fresh live Tier 0 taboo and PR/MR re-verification. Apply approved repository-content changes only on a dedicated cleanup branch in a dedicated cleanup pull request with CI proof (required checks passing) — never on `main` or bundled into feature work.

## Conditional references

Load only matching references, once per task:

- Local worktrees, local/remote branches with squash-merge PR/MR checks, stale open PR/MR triage, old logs, and non-Git disk hogs → [git and local hygiene](references/git-and-local-hygiene.md)
- Stale tests, obsolete agent artifacts, dead references, and cross-host instruction contradictions or drifted duplicates → [repo content hygiene](references/repo-content-hygiene.md)
- Safety tiers, finding schema, owner-split state, post-merge `worktree + branch` markers, protection list, weekly snapshots, and value proof → [reporting and state](references/reporting-and-state.md)
