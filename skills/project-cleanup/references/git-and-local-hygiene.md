# Git and Local Hygiene

Load this reference when inspecting local Git worktrees, local or remote branches, stale open PRs or MRs, old logs, or non-Git disk hogs.

## Default thresholds

All thresholds are defaults and can be overridden per run or in runner configuration:

- **Stale open PRs or MRs:** `>= 21 days` without commit or review activity.
- **Old logs:** `>= 14 days` since last modification.
- **Standalone non-Git disk hogs:** `>= 50 MB`.

## 1. Local Git worktrees

1. Enumerate worktrees with `git worktree list --porcelain`. Never propose deleting the primary checkout or the current working directory.
2. For each secondary worktree, verify live clean state before classifying it as removable:
   - Run `git -C <worktree-path> status --porcelain` and check for staged changes, unstaged changes, untracked files, or dirty submodules.
   - Check the worktree's Git directory for active operations (`MERGE_HEAD`, `REBASE_HEAD`, `CHERRY_PICK_HEAD`, `BISECT_LOG`, `rebase-merge/`, `rebase-apply/`).
   - If any change, untracked file, dirty submodule, active operation, or unreadable path is found, classify the worktree as `taboo-blocked` (Tier 0).
   - A clean secondary worktree whose checked-out branch or detached `HEAD` still has unpushed commits, an unverified merge status, or an open PR or MR is not redundant and remains `taboo-blocked` (Tier 0).
3. Cross-reference post-merge markers in `<git-common-dir>/cleanup-candidates.json` (see [reporting and state](reporting-and-state.md)). Markers are discovery hints only; live Tier 0 checks always override a stale marker if the worktree was reused or modified.

## 2. Local branches and squash-merge verification

Never rely on `git branch --merged` alone: squash merges and rebase merges create new commits that Git ancestry checks do not see as merged.

1. Gather local branch signals together:
   - Git ancestry (`git branch --merged <default>`) and upstream tracking (`git branch -vv`, including `: gone]`).
   - Unpushed commit count against upstream (`git rev-list --count @{u}..HEAD`), or against `<default>` when no upstream is configured.
   - Live forge PR/MR status:
     - **GitHub:** `gh pr list --state all --head <branch>` (or read-only GitHub MCP tools).
     - **GitLab:** `glab mr list --state all --source-branch <branch>` (or read-only GitLab MCP tools).
2. Confirm no newer unmerged commits exist on the local branch after the PR or MR merged or closed (compare the local branch tip SHA against the merged/closed PR/MR head SHA when available).
3. **Unverified forge fallback:** If forge CLI or MCP access is unavailable, unauthenticated, or errors, mark squash/rebase merge status as `unverified` and classify any branch not proven merged by Git ancestry and free of unpushed commits as `taboo-blocked`. Never guess merge status.
4. Never propose deleting the currently checked-out branch, the default branch (`main`, `master`, or repository default), protected or release branches, or protection-list entries.

## 3. Remote branches (GitHub and GitLab) and stale open PRs/MRs

1. Inspect remote branches on GitHub and GitLab whose associated PR or MR is merged or closed and that are not default, protected, release, or protection-list branches.
2. Verify that no newer unmerged commits were pushed to the remote branch after the PR or MR merged or closed (compare the remote ref SHA to the PR/MR head SHA). If forge verification is unavailable, mark as `unverified` and block deletion.
3. **Execution boundary:**
   - **Weekly Cleaner-Bot mode:** Strictly read-only. Report candidates only; never delete remote branches.
   - **On-demand single-repository mode:** Remote deletion of merged or closed branches is allowed **only** after explicit per-item user approval and fresh live Tier 0 taboo and PR/MR re-verification immediately before deletion (for example `git push <remote> --delete <branch>`).
4. **Stale open PRs and MRs (`>= 21 days` without commit or review activity):**
   - Open PRs and MRs are a **hard taboo (Tier 0)** for deletion or automatic closing.
   - Classify them strictly as `triage-only` and report the PR/MR URL, age since last activity, author, and draft/review state. Recommend human review, rebase, or manual closing.

## 4. Old logs

1. Inspect bounded, project-local log locations only (such as `logs/`, `*.log`, and local debug or test log artifacts) older than the age threshold (default `>= 14 days`).
2. Record modification age, size, and whether the file is tracked in Git (`git ls-files`).
3. Never propose deleting Git-tracked test fixtures, active or open log files, or files outside the project root.
4. Handle an accidentally Git-tracked old log that is not a test fixture as a Tier 3 repository-content cleanup PR rather than a local Tier 2 deletion, because a local deletion would dirty the working tree.

## 5. Non-Git disk hogs in old or redundant worktrees

1. Measure untracked or ignored dependency, build, and cache directories inside old or post-merge worktrees using read-only size inspection (`du -sk` or platform equivalent), including: `node_modules`, `dist`, `build`, `.next`, `.nuxt`, `target`, `.venv`, `.cache`, `.turbo`, `.parcel-cache`, `.gradle`, `vendor`, and local coverage or test-output directories.
2. **Avoid double-counting:**
   - When an entire clean redundant worktree is proposed for deletion, count its non-Git directories once inside that worktree's reclaimable total. Do not report the same bytes a second time as standalone disk hogs.
   - Report standalone non-Git disk hogs (`>= 50 MB` default) separately only inside inactive worktrees that must stay for now (for example, blocked by a Tier 0 taboo or kept on the protection list).
3. Clearly separate measured totals from any unmeasured or inaccessible directories.
