# Git and Local Hygiene

Load this reference when inspecting local Git worktrees, local or remote branches, stale open PRs or MRs, old logs, or non-Git disk hogs.

## Default thresholds

All thresholds are defaults and can be overridden per run or in runner configuration:

- **Stale open PRs or MRs:** `>= 21 days` without commit or review activity.
- **Old logs:** `>= 14 days` since last modification.
- **Standalone non-Git disk hogs:** `>= 50 MB`.

## 1. Local Git worktrees

1. Enumerate worktrees with `git worktree list --porcelain`. Never propose deleting the primary checkout or the current working directory.
2. Check each secondary worktree during discovery and again immediately before removal:
   - Run `git --no-optional-locks -C "$worktree" status --porcelain=v1 -z --untracked-files=all --ignored --ignore-submodules=none`. Process the full NUL-delimited result locally without refreshing the index on disk. Block on errors, unreadable paths, or incomplete output.
   - Staged or unstaged changes, untracked files (`??`), and dirty submodules block removal. Inspect ignored paths (`!!`) too, including those inside generated directories. Block on local data (e.g. `.env`), protected paths, or anything of unknown value. Only proven reproducible outputs may be included in the worktree removal proposal. Name them in the approval request. Never force removal.
   - Check the worktree's Git directory for active operations (`MERGE_HEAD`, `REBASE_HEAD`, `CHERRY_PICK_HEAD`, `BISECT_LOG`, `rebase-merge/`, `rebase-apply/`).
   - Apply section 2 to the checked-out branch or detached commit. Any blocker, active operation, or failed verification makes the worktree `taboo-blocked` (Tier 0).
3. Cross-reference post-merge markers in `<git-common-dir>/cleanup-candidates.json` (see [reporting and state](reporting-and-state.md)). Markers are discovery hints only; live Tier 0 checks always override a stale marker if the worktree was reused or modified.

## 2. Local branches and squash-merge verification

Never rely on `git branch --merged` alone: squash merges and rebase merges create new commits that Git ancestry checks do not see as merged.

1. Read each candidate's full ref, commit (`candidate_oid`), remote, and upstream ref with `git for-each-ref --format='%(refname) %(objectname) %(upstream:remotename) %(upstream:remoteref)' refs/heads/`. For a detached worktree use its own `HEAD` from the worktree listing. Never substitute the caller's checkout.
2. Check live PR/MR status via read-only forge tools or the commands below. Match the source repository and branch, check all pages, and obtain the source head SHA at merge or closure. Any open PR/MR blocks deletion.
   - **GitHub:** `gh pr list --state all --head "$branch" --json url,state,headRepositoryOwner,headRepository,headRefName,headRefOid`
   - **GitLab:** `glab mr list --all --source-branch "$branch" --output json`
3. If the candidate tracks its published branch, obtain the exact upstream ref's live SHA (`upstream_oid`) with `git ls-remote --refs "$remote" "$upstream_ref"`. With both commits available locally, `git rev-list --count "$upstream_oid..$candidate_oid"` counts candidate commits missing upstream. A positive count blocks deletion. Zero alone cannot establish a merge. For a missing or deleted upstream, skip this count and proceed to step 4. Never count commits against the default branch as unpushed.
4. Require proof for every candidate. Check ancestry against the live default tip with `git merge-base --is-ancestor "$candidate_oid" "$default_oid"`.
   - Exit 0 proves ancestry. Exit 1 requires an exact candidate commit match to the verified PR/MR source head at merge or closure. Any other exit blocks deletion.
   - For squash or rebase merges compare the original head SHA, never the resulting merge commit. Disclose any closed, unmerged work before approval.
5. On mismatched tips, ambiguous evidence, or failed checks, mark the result `unverified` and the candidate `taboo-blocked`. This includes unavailable forge access when open requests cannot be ruled out. Recheck the approved commit and these conditions immediately before deletion.
6. Never propose deleting the default branch (`main`, `master`, or repository default), protected or release branches, or protection-list entries. Keep branch deletion separate from worktree removal. Only consider deleting a branch once no worktree has it checked out.

## 3. Remote branches (GitHub and GitLab) and stale open PRs/MRs

1. Inspect remote branches on GitHub and GitLab whose associated PR or MR is merged or closed and that are not default, protected, release, or protection-list branches.
2. Verify that the remote has a single push destination matching the reviewed repository. Record the full live SHA from `git ls-remote --refs "$remote" "refs/heads/$branch"` as `verified_oid` in the proposal. Require an exact match with the source head SHA from section 2. Missing or ambiguous evidence is `unverified` and blocks deletion.
3. **Execution boundary:**
   - **Weekly Cleaner-Bot mode:** Strictly read-only. Report candidates only; never delete remote branches.
   - **On-demand single-repository mode:** Remote deletion of merged or closed branches requires explicit per-item user approval and fresh live Tier 0 and PR/MR checks immediately before deletion. Require the same repository, ref, and nonempty approved SHA. Use only `git push --force-with-lease="refs/heads/$branch:$verified_oid" "$remote" ":refs/heads/$branch"`. If the ref changes or the lease fails, stop and require a new review and approval. Never retry without the lease.
4. **Stale open PRs and MRs (`>= 21 days` without commit or review activity):**
   - Open PRs and MRs are a **hard taboo (Tier 0)** for deletion or automatic closing.
   - Classify them strictly as `triage-only` and report the PR/MR URL, age since last activity, author, and draft/review state. Recommend human review, rebase, or manual closing.

## 4. Old logs

1. Inspect bounded, project-local log locations only (such as `logs/`, `*.log`, and local debug or test log artifacts) older than the age threshold (default `>= 14 days`).
2. Record modification age, size, and whether the file is tracked in Git (`git ls-files`).
3. Never propose deleting Git-tracked test fixtures, active or open log files, or files outside the project root.
4. Handle an accidentally Git-tracked old log that is not a test fixture as a Tier 3 repository-content cleanup PR rather than a local Tier 2 deletion, because a local deletion would dirty the working tree.

## 5. Non-Git disk hogs in old or redundant worktrees

1. Measure untracked or ignored dependency, build, and cache directories inside old or post-merge worktrees using read-only size inspection (`du -sk` or platform equivalent), including: `node_modules`, `dist`, `build`, `.next`, `.nuxt`, `target`, `.venv`, `.cache`, `.turbo`, `.parcel-cache`, `.gradle`, `vendor`, and local coverage or test-output directories. Apply the same ignored-file and reproducibility checks from section 1 before proposing or deleting a standalone directory.
2. **Avoid double-counting:**
   - When an entire clean redundant worktree is proposed for deletion, count its non-Git directories once inside that worktree's reclaimable total. Do not report the same bytes a second time as standalone disk hogs.
   - Report standalone non-Git disk hogs (`>= 50 MB` default) separately only inside inactive worktrees that must stay for now (for example, blocked by a Tier 0 taboo or kept on the protection list).
3. Clearly separate measured totals from any unmeasured or inaccessible directories.
