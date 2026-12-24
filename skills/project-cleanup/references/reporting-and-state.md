# Reporting, Safety Tiers, and State

Load this reference when formatting findings, enforcing safety tiers, managing owner-split state (snapshots, protection lists, post-merge markers), or producing week-over-week value proof.

## Safety tiers and hard taboos

| Tier | Applies to | Default / Weekly Cleaner-Bot | On-demand after explicit approval |
| --- | --- | --- | --- |
| **Tier 0 — Hard Taboo (Blocked)** | Worktrees with uncommitted or unsaved changes (staged, unstaged, untracked, dirty submodules, active merge/rebase/cherry-pick/bisect) or ignored files of unknown value or without a reproducible source. Branches with unpushed commits or unverified merge status, **open PRs or MRs**, default, protected, or release branches, and protection-list entries. | Report only as `taboo-blocked` (with reason), `triage-only` (stale open PRs/MRs), or suppressed count (protection list). | **Never auto-deleted or auto-closed.** User must resolve manually first (commit/stash/push, close PR/MR, or remove protection). |
| **Tier 1 — Read-Only Proposal (Default)** | All weekly Cleaner-Bot runs and all initial on-demand single-repository runs. | Full discovery, evidence, risk assessment, disk estimate, and week-over-week comparison. Zero target mutations. | N/A |
| **Tier 2 — Local / Remote Git & Disk Cleanup** | Clean redundant worktrees (including their non-Git disk hogs), merged or closed local branches (including verified squash merges), old logs (`>= 14 days`), standalone non-Git disk hogs (`>= 50 MB`), and merged or closed remote branches. | Propose with exact target, evidence, risk, and reclaimable size. | Delete **only explicitly approved items** after fresh live Tier 0 taboo and PR/MR re-verification immediately before each delete. |
| **Tier 3 — Repository Content Cleanup PR** | Stale tests, obsolete skills/rules/commands/subagents, dead or broken references, obsolete duplicate instruction copies. | Propose with file/line evidence, risk, and PR or handoff scope. | Create a **dedicated cleanup branch and pull request** scoped only to approved items, verified with **CI proof** (required checks passing). Never bundle into feature work or commit directly to `main`. |

## Owner-split state storage

Keep target repositories free of bot snapshots and machine-local paths by splitting state by owner:

1. **Weekly Cleaner-Bot snapshots and cross-project protection list (runner-owned):**
   - Store outside target repositories in the runner's state directory, such as Project Agent Store `internal/cleanup/` for the bot or `~/.config/geldmacher-efficiency/project-cleanup/` locally (for example `protection-list.json` and weekly snapshots `snapshots/YYYY-MM-DD.json` or `latest-snapshot.json`).
   - Weekly runs may write only the new snapshot to this runner-owned location; never write snapshots into target repositories.
2. **Local post-merge `worktree + branch` markers (machine-local, untracked):**
   - Store in `<git-common-dir>/cleanup-candidates.json` (resolve `<git-common-dir>` with `git rev-parse --git-common-dir`).
   - Automatically shared across all worktrees of the repository while remaining untracked and outside committed Git history.
3. **Optional team-shared repository protection list (repo-owned, opt-in):**
   - Store in `.agents/cleanup-ignore.json` only when a repository explicitly wants team-shared branch or path exclusions in Git; otherwise keep protections runner-local.
   - Evaluate the union of runner-level and repository-level protection lists: a match in either protects the item.

## Mandatory finding contract

Every reported finding must carry these fields:

- `fingerprint`: stable normalized identifier (`<repo>:<category>:<normalized-target>`) for week-over-week tracking.
- `category`: `worktree` | `local-branch` | `remote-branch` | `stale-pr` | `old-log` | `disk-hog` | `stale-test` | `obsolete-agent-artifact` | `dead-reference` | `instruction-contradiction`.
- `target`: exact repository, path, worktree, branch, or PR/MR URL.
- `safety_tier`: `taboo-blocked` | `triage-only` | `local-approval-needed` | `repo-pr-needed`.
- `evidence`: exact observed command or tool fact (for example PR merge method and date, verified branch SHA, ignored-file inventory, `du -sk` size, or missing link target at file:line).
- `risk`: concrete impact if removed or left unaddressed, plus any unverified gap (for example forge access unavailable).
- `recommendation`: exact next step (delete after explicit approval, open dedicated cleanup PR, hand off to `context-optimization` or `rtk-filter-design`, or manual triage).

## Value proof contract

Lead every cleanup report with a compact summary block:

- **Estimated reclaimable disk space:** human-readable total (MB/GB) broken down by clean redundant worktrees (counting their non-Git `node_modules`, build, and cache directories once), standalone non-Git disk hogs, and old logs. Explicitly list any unmeasured or inaccessible paths.
- **Week-over-week delta (by `fingerprint`):**
  - `carried_over_from_last_week`: count and grouped list of open findings whose `fingerprint` was already open in the previous weekly snapshot.
  - `new_this_week`: count of newly discovered open findings.
  - `resolved_since_last_week`: count of prior-week open findings no longer present.
  - On the first run or when no prior snapshot exists, state `Baseline run (no previous weekly snapshot available)` — never fabricate prior counts.
- **Protected items skipped:** report `N protected items skipped` with the protection source (`runner protection list` or `.agents/cleanup-ignore.json`) so allowlisted entries stay auditable without repeating weekly noise.

## Post-merge `worktree + branch` marker schema

No plugin hooks or background daemons are used. Record merged candidates on demand (for example `/project-cleanup mark-merged` or a workflow post-merge step) into `<git-common-dir>/cleanup-candidates.json`. Always record **both** `worktreePath` and `branch` together:

```json
{
  "schemaVersion": 1,
  "candidates": [
    {
      "repo": "owner/repo",
      "worktreePath": "/path/to/worktrees/feat-x",
      "branch": "feat/x",
      "remote": "origin",
      "remoteBranch": "feat/x",
      "prUrl": "https://github.com/owner/repo/pull/42",
      "mergeMethod": "squash",
      "mergedAt": "2026-12-20T14:30:00Z",
      "markedAt": "2026-12-20T14:31:00Z"
    }
  ]
}
```

**Stale-marker safety invariant:** A marker accelerates discovery only. Before proposing or executing deletion, repeat the [live worktree, branch and forge checks](git-and-local-hygiene.md). If a marked worktree or branch gained uncommitted changes, ignored local data, unpushed commits, or a reopened PR/MR, live verification overrides the marker, transitions the item back to `taboo-blocked`, and refuses deletion. When no marker exists (such as a Web UI merge), live Git and forge checks still discover the candidate.

## Protection list schema

```json
{
  "schemaVersion": 1,
  "protected": [
    {
      "scope": "branch",
      "repo": "owner/repo",
      "pattern": "release/*",
      "reason": "Long-lived release maintenance branches",
      "reviewAfter": "2027-06-01"
    },
    {
      "scope": "project",
      "repo": "owner/legacy-archive",
      "reason": "Frozen archive — skip weekly Cleaner-Bot scan",
      "reviewAfter": null
    }
  ]
}
```

Supported scopes: `project`, `worktree`, `branch` (local or remote), `path` (logs, disk hogs, or repository files), and `pr`.

**Expiry invariant:** When a `reviewAfter` date is reached, never auto-delete the item and never drop its protection silently. Surface a single low-noise governance reminder asking the user whether the protection still applies.

## Operating modes

- **Mode A — Weekly Cleaner-Bot (multi-project, strictly read-only):** Scan the supplied active projects, apply the protection list, compare open `fingerprint` sets against last week's snapshot, write the new snapshot only to runner state, and return one consolidated report leading with value proof, top actionable proposals, stale open PR/MR triage, and `context-optimization` handoffs.
- **Mode B — On-demand single repository (interactive):** Start read-only and present proposed findings. After explicit per-item approval, execute Tier 2 local or merged/closed remote deletions only after fresh live Tier 0 re-verification and report verified reclaimed disk space. Route approved Tier 3 repository-content edits into a dedicated cleanup branch and pull request with CI proof.
