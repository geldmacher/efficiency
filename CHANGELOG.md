# Changelog

All notable changes to this project are documented in this file.

## Unreleased

### Added

- Add the portable `project-cleanup` skill (Codex display name `Project Cleanup`) across all four targets (Agent Plugins, Grok Build, Codex, and OpenCode 2.1.2) for read-only weekly Cleaner-Bot audits and on-demand single-repository hygiene. Covers local Git worktrees, GitHub and GitLab local/remote branch cleanup with squash-merge PR/MR verification, stale open PR/MR triage (`>= 21 days` default), old logs (`>= 14 days` default), non-Git disk hogs in old worktrees (`>= 50 MB` default), stale tests (reusing `test-surface.md`), obsolete or broken agent artifacts, cross-host instruction contradictions (handing off active redesign to `context-optimization`), owner-split state (`internal/cleanup/` or `~/.config/geldmacher-efficiency/project-cleanup/`, untracked `<git-common-dir>/cleanup-candidates.json` for `worktree + branch` post-merge markers, optional `.agents/cleanup-ignore.json`), hard Tier 0 taboos with live pre-deletion re-verification, dedicated cleanup PRs with CI proof for repository-content edits, and week-over-week value proof.

## 7.0.0

### Installation changes

Existing Marketplace installations use their usual native update after the new catalog version appears. For a direct installation made with a previous installer, perform a **one-time clean reinstall**. Older installers, earlier receipts, and downgrades are unsupported. Stop if ownership is unclear, the host still lists a competing source, or only part of an installation remains. Inspect both paths in any diagnostic before proceeding.

1. Identify the active version and source. Save your changes outside the plugin load path. Keep unrelated entries, settings and hook trust.
2. Remove only this plugin's registration for the relevant host.
   - **Codex** — Inspect `codex plugin list --json`. Use `codex plugin remove <exact-id>` with the listed ID. Remove just the matching local source from `~/.agents/plugins/marketplace.json`. Leave host caches alone. The local folder is `~/.codex/plugins/geldmacher-efficiency`.
   - **Grok Build** — Disable the local import in Customize. The local folder is `~/.cursor/plugins/local/geldmacher-efficiency`.
   - **OpenCode** — Unregister only `~/.config/opencode/geldmacher-efficiency/skills` in `opencode.json` and remove only commands you verified belong to this plugin. Keep JSONC and other commands intact. The local folder is `~/.config/opencode/geldmacher-efficiency`.
3. Move that plugin folder and its sibling `.geldmacher-efficiency.release` outside the load path. Inspect any missing or unexpected files before continuing. Confirm the old source is inactive.
4. Install once from the Marketplace or use a trusted checkout of this release with Node.js 22 or newer. Start a fresh session and confirm a single active source, version and skill.

When switching from the Marketplace to direct releases, first remove this plugin's registration in Codex or OpenCode, or disable its Marketplace copy in Grok Build Customize. Merely disabling a Codex entry leaves it registered.

For direct installation, use a new directory. Replace `codex` with `cursor` for Grok Build or `opencode` for OpenCode. Review the destination, version and `archive_sha256` from the preview and set `archive_sha256` to that exact value. Add `--confirm-local-source` on apply only after checking Customize on Grok Build or Plugins Directory when the Codex CLI is unavailable.

```sh
npm run install:release -- --host codex --download-dir ./release
npm run install:release -- --host codex --release-dir ./release --dry-run
npm run install:release -- --host codex --release-dir ./release --archive-sha256 "$archive_sha256"
```

Use `efficiency-install-release` for subsequent direct updates. This release requires schema 3 provenance and both release checks.

## 6.2.3

- Exclude colocated tests, their snapshots and source maps from plugin packages. Reject leaked tests and repository guides. Compare packaged skills to source so an omission shared by all targets fails the build checks.

## 6.2.2

### Changed

- Slim built plugin targets by excluding non-runtime repository documentation (`CHANGELOG.md`, `docs/usage.md`, and `README.md`) from all targets and unreferenced `assets/logo.svg` from targets whose manifests do not declare a logo (`opencode`, `agent-plugins`), while preserving `LICENSE`, `docs/installation.md` (linked by `efficiency-install-release`), and manifest-referenced `assets/logo.svg` in Grok Build (`cursor`) and Codex.

## 6.2.1

### Changed

- Reconcile RTK instructions with stable 1.4.0. Bare `rtk init` in an interactive non-CI terminal now opens guided agent and reviewed-pipeline menus, while explicit agent flags (`--agent cursor`, `--codex`, `--opencode`), `--dry-run`, non-TTY stdio, and CI skip those menus so setup and update commands stay non-interactive. `rtk init` preserves existing file permissions and ACLs and replaces backup symlinks atomically (so project-scoped Codex uninstall checks `.codex/hooks.json` only). `rtk init --opencode --uninstall` requires `-g`. Opt-in telemetry pings restrict reported names to built-in public lists plus 30-day usage counts, prompt prior v1 opt-ins once more (`consent_version = 2`), and edit only `[telemetry]` keys in `config.toml` without overwriting invalid TOML. Hook-owned `ask` decisions on Claude Code emit a distinct `permissionDecisionReason`; Cursor and Codex hook payloads are unchanged. `schema_version = 1` TOML filters support an optional `exclude_command` regex, `rtk pipeline status` validates the live configuration and exits 1 when it does not load cleanly or drops files, built-in filters update `jj log` (diff flags pass through), `jest` (only a leading `run` is dropped), `vitest` (Vitest 5 JSON report files, coverage, file-load failures, dependency frame trimming, and `--` reporter boundary), `rtk log` (unclassified line count and samples), and `rtk grep` (passthrough when `grep` rejects RTK's parse flags), and `rtk gain --failures` honors `--project` scoping (tracking schema 5). Hook registration remains verified at RTK 1.0.0; the 1.4.0 behavior was read from the release notes and source and was not executed here.

## 6.2.0

- Keep earlier inline Codex blocks recognizable during setup. Give explicit response formats priority and resolve required design references from the active package even for answer-only requests.
- Check conflicting writes across legacy and upgraded clients. Require a safe alternative when compatibility would otherwise allow silent data loss.
- Load the quick design check separately. Explicit reviews, simplifications and material complexity risks still get the full comparison.
- Keep all four questions available before test edits, including small changes. Preserve reply requirements and the conditions for post-change verification and repeated manual edits.
- Add `npm run measure:context` and check packaged guidance budgets during release validation.

The quick design check uses less context. The base rule grew to cover conflicting writes even when the agent cannot read the design references. Live confirmation of code-only replies, reference loading and mixed-client saves in Grok Build is still pending for this version.

## 6.1.2

- Document the automatic marketplace catalog synchronization boundary in the release skill and release checklist, and add a workflow contract test covering `.github/workflows/notify-marketplace.yml`.
- Release readiness no longer calls `gh api user`. It requires `gh api repos/<owner>/<repo>` to succeed, accepts push, maintain, or admin on that payload, and otherwise confirms contents write with a dry-run receive-pack probe that creates no ref. GitHub App installation tokens report every repository permission flag false even when they can publish.

## 6.1.1

- Upgrading from older installs (Grok Build, Codex, OpenCode). The Marketplace is the default source. Older local copies and release installs are not removed automatically.
- Grok Build: Check Customize and keep only the Marketplace copy active. Remove any copy under `~/.cursor/plugins/local/geldmacher-efficiency`. If only `.geldmacher-efficiency.release` is left there, delete that folder before you use the release installer, because otherwise the installer stops with "interrupted state".
- Codex: Run `codex plugin list`. If the same plugin also shows up as a personal entry, remove that entry. Optionally delete the old `~/.codex/plugins/geldmacher-efficiency` folder.
- OpenCode: Run `opencode plugin update 'github:geldmacher/marketplace#main::path:opencode/geldmacher-efficiency'`, then `opencode plugin list`. In `opencode.json`, `skills` should not list any `~/.config/opencode/geldmacher-efficiency/skills` path. Remove the old `commands/install-new-release-from-repo.md`.
- Then start a fresh session and check source and version.

## 6.1.0

- Bind GitHub release installs to the previewed archive and require a Grok Build source check before applying. Preview rejects unsupported provenance without running the downloaded installer.
- Restore the verified GitHub release install, update, and rollback skill alongside the preferred Geldmacher Marketplace.
- Restore the one-time upgrade for Efficiency 3.6.0–3.10.0 and the installer path used by earlier releases.

## 6.0.1

### Fixed

- Show short Efficiency skill names in Codex and list each skill once in the Grok Build slash menu.

## 6.0.0

### Changed

- Use the central Geldmacher Marketplace for installation and updates. Standardize the verified release ZIP instructions and keep developer deployments separate.

### Removed

- Remove the standalone marketplace and the previous release installer entry points.

## 5.0.0

### Changed

- Use `/efficiency-install-release` in Grok Build and `$geldmacher-efficiency:efficiency-install-release` in Codex. The released Grok Build and Codex packages retain the script address used by older installers.
- Notify the Geldmacher Marketplace when a stable release is published.

## 4.3.0

### Added

- Add a Grok Build marketplace manifest so Efficiency can be installed into a Grok Build account through Customize → Add → From GitHub Repository.

## 4.2.1

### Changed

- Name the desktop app Grok Build, formerly Cursor as of 2026-11-30, in install, usage, manifest, and reload instructions. The release host stays `cursor`. Local plugins remain at `~/.cursor/plugins/local/geldmacher-efficiency`, with manifest `.cursor-plugin/plugin.json`. Reload Grok Build, or run Developer: Reload Window, before expecting the plugin to load. The Grok Build Terminal UI (`grok`, `~/.grok/plugins/`) is not a release host. No installer selects `/Applications/Cursor.app`, `/Applications/Grok Build.app`, or `~/Applications/Grok Build.app`.
- Clarify that the Grok Build editor loads same-name local and Marketplace copies together and that native shell policy determines whether rewritten RTK commands require approval.

## 4.2.0

### Changed

- Reconcile RTK instructions with stable 1.3.0. `AGENTS.md` counts `@RTK.md` only as a whole line, and init leaves a sentence that mentions it. `CLAUDE.md` stays a substring check. Codex treats `RTK.EXE` as its hook binary; Cursor still requires the exact command `rtk hook cursor`. A deny or an ask that appears only after a line continuation is joined is a policy result, and Cursor prints `{}` for both deny and defer. Shell rewrite delegates call `rtk rewrite --`, and the Claude, Cursor, and Pi scripts refuse to rewrite below 0.25.0. A Claude swap leaves a filtered chain that includes an excluded command or `rtk`. `nix search` is the new built-in filter; `jj` compacting is `jj log` only; `rtk make` keeps the tail. An all-oversized `rtk gain` history is not empty, and `rtk gain --history --format json` reports recall output separately from `Saved`. Hook registration remains verified at RTK 1.0.0; the 1.3.0 behavior was read from the release notes and source and was not executed here.

## 4.1.0

### Fixed

- Cursor and Codex installs of Efficiency 3.6.0 through 3.10.0 can update again. Their helper accepts only provenance schema 1 and rejects schema 2 `provenance.json` before it replaces files. New releases keep schema 2 `provenance.json`, so OpenCode and Efficiency 3.11.0 through 4.0.3 keep the normal update path, and also publish `provenance.schema1.json` bound by a checksum line in `RELEASE_NOTES.md`. The one-time program in the installation guide checks that binding, then runs the installer from the verified archive.

### Changed

- The updater accepts provenance schemas 1 and 2 explicitly. A newer schema installs only when `provenance.schema2.json` passes the schema 2 checks and the installer inside that verified archive reports the same archive hash. Otherwise the updater stops with the manual command and does not install.

## 4.0.3

### Changed

- Reconcile RTK instructions with stable 1.2.1. The OpenCode plugin resolves the `rtk` the spawned shell will run, checking `PATH` before `RTK_BIN`, then standard install directories, and appends that directory to the shell `PATH`. Init leaves a compound user hook in place and treats a legacy `rtk-rewrite.sh` entry as a single executable invocation. A fallback command, including one after a valueless global flag, checks that legacy script before it runs. `tracking.history_days` is the retention window. A terminal `rtk gain` may end with one RTK Pro line, and a tracking migration that cannot run still shows the stored history. Hook registration remains verified at RTK 1.0.0; the 1.2.1 behavior was read from the release notes and source and was not executed here.

## 4.0.2

### Changed

- On Cursor and OpenCode, `install-new-release-from-repo` and `rtk-update` load only when you invoke them by name. Their descriptions are no longer offered for automatic selection. `efficiency`, `context-optimization`, `rtk-setup`, and `rtk-filter-design` stay selectable from the task. Codex still lists every skill, because it does not read `disable-model-invocation` and these skills do not ship a Codex invocation-policy file.

## 4.0.1

### Changed

- Reconcile RTK instructions with stable 1.2.0. Windowed `rtk read` savings, gain timings, and monthly ccusage economics are interpreted from that release. Cursor leaves a command unchanged when its settings file cannot be loaded. Project-scoped Codex uninstall exits 2 when the hook guard refuses. The OpenCode plugin install is independent of the accompanying agent setup. A user Claude swap rule can rewrite a command RTK has no filter for, including a program called by path. Official Linux deb, rpm, and aarch64 packages are static musl builds. Hook registration remains verified at RTK 1.0.0; the 1.2.0 behavior was read from the release notes and source and was not executed here.

## 4.0.0

- Use `/efficiency-install-release` or `@efficiency-install-release` to update in OpenCode. Give commands an ownership marker and preserve unrelated files during deploy and uninstall.
- Describe shared OpenCode configuration without naming other plugins.

## 3.14.0 - 2026-11-02

### Changed

- Install and local deploy no longer write copies of `opencode.json`, command files, or old plugin directories. They do not create `.backup-*` directories, `~/.geldmacher-release-backups`, or `~/.config/opencode/.local-deploy-backups`. A failed shared OpenCode write in the same run is restored from the bytes kept in memory. Any other failure stops and reports what changed. Rollback means installing an older GitHub release.
- The release installer reads OpenCode JSONC with a small in-repo reader and no runtime dependency. It starts from a repository checkout with Node.js 22 or newer and does not need `npm ci`. `jsonc-parser` remains a development dependency used to compare that reader. Thanks to @bfs2021 for the JSONC reader edge cases from #13.
- CI runs the installer with `--help` and `--dry-run` from a clean checkout before `npm ci`.

## 3.13.0 - 2026-10-25

### Changed

- Add a test-surface cue for tests whose assertions still hold when the implementation under test returns nothing or an empty or default value. It complements assertion-free coverage probes and stays a mental check, with no mutation tool, score, or coverage gate. Idea from [ub-mode](https://github.com/unclebob/ub-mode).

## 3.12.0 - 2026-10-23

### Changed

- Before adding complexity for a speculative or vanishingly unlikely race, concurrency, or security edge case, explain the concrete failure mode, its likelihood, and the complexity cost to the user and get their buy-in. Evidence-backed security, correctness, or data-loss risks, stated requirements, and existing protections need no extra buy-in. Adapted from OpenCode's `AGENTS.md`.

## 3.11.0 - 2026-10-21

### Added

- Add an OpenCode 2.1.2 package next to Cursor and Codex, including `geldmacher-efficiency-opencode-vX.zip`, skill discovery through the global `skills` array, and one command per skill so it can be called as `/name` or `@name`.
- `npm run deploy:local` accepts `--opencode-only`. It merges Efficiency into the shared OpenCode config used by Workflow and Design. Before every write that changes `opencode.json` or an Efficiency command, it saves a timestamped backup under `~/.config/opencode/.local-deploy-backups/geldmacher-efficiency/` and leaves it on disk. A failed deploy restores those files from that backup. `npm run deploy:uninstall` removes only Efficiency's entries, and a second unchanged deploy does not write.
- Before a backup, overwrite, or rollback of `opencode.json` or an Efficiency command, a concurrent-change check compares the current bytes and, except on Windows, the permission mode with the snapshot from planning or from the write being undone. If either differs, the current file is left in place. Writes preserve the existing permission mode.

### Changed

- New releases use provenance schema 2 with targets `cursor`, `codex`, and `opencode`. Schema 1 documents that list only Cursor and Codex remain valid.
- Parse OpenCode JSONC with `jsonc-parser` 3.3.1. A parse error aborts before the shared config is changed.

### Upgrade

Installations of 3.10.0 need a one-time manual upgrade using the [installation guide from the v3.11.0 release tag](https://github.com/geldmacher/efficiency/blob/v3.11.0/docs/installation.md), because the 3.10.0 update helper only understands provenance schema 1.

## 3.10.0 - 2026-10-14

### Changed

- RTK 1.0.0 compatibility (bypass, gain, licence/rtk-oss, pipeline trust).

## 3.9.2

### Changed

- Put the recommended setup and everyday use at the start of the README. Explain Cursor's automatic rule, Codex's optional persistent guidance, and when to request a focused skill assessment.
- Provide complete Cursor and Codex requests in the usage guide, with expected results and next steps. Clarify the distinction between recommendations and requested implementation, and between RTK terminal-output reduction and evidence of lower total task cost.

## 3.9.1

### Changed

- Pull request and change-summary drafts may include compact sketches and existing before/after evidence. Pull request drafts may also describe rollback difficulty and affected people or systems, distinguishing code reverts from data changes or external effects. These additions remain optional in the existing change-communication guidance. Adapted from [Matt Pocock's `/pr` skill](https://github.com/mattpocock/skills/blob/main/skills/engineering/pr/SKILL.md), which builds on [Humanlayer's `show-me` skill](https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md) by Dex Horthy.

## 3.9.0

### Changed

- Add Pareto prioritization to the shared Cursor and Codex guidance, with detailed task-effort advice and a usage example. Focus on the highest-impact work while preserving all agreed requirements, required checks, and necessary safeguards; treat "80/20" as a heuristic and stop optional refinement when it adds no material value.

## 3.8.1

### Changed

- When a review covers agent instructions, or a change that exists only to stop an agent repeating a mistake, prefer a test or lint the repository can run, or removing the need for the instruction, over a new always-on prose rule. Keep concise guidance when the agent still needs the requirement, even if a check also enforces it.

## 3.8.0

### Added

- Add `rtk-update` for updating an existing RTK installation and checking its host integration, with a matching Cursor command. A bare invocation requests the latest official stable release; inspection and preview requests remain read-only, and missing RTK routes to first installation through `rtk-setup`.

### Changed

- Share RTK lifecycle and integration instructions between setup and update without duplicating the helper or host procedures. Keep existing `rtk-setup` update requests working through delegation and route the plugin installer's accepted RTK companion to the appropriate skill.
- Document RTK 0.51.0's Cursor-only setup scope and explicit shell syntax for generic runners.

## 3.7.1

### Changed

- Clarify Codex RTK hook trust and execution status in setup guidance. Add missing localized status messages during authorized integration changes, preserve custom messages, and distinguish configured metadata from unverified dialog titles.

## 3.7.0

### Added

- Install or update Rust Token Killer from official stable releases through the existing `rtk-setup` skill, with package-manager ownership checks, retained previews, exact target verification, and protection for pinned, manual, development, or newer installations.
- Check optional RTK after a successful Efficiency installation or update, including an unchanged repeat. Offer installation or update with host integration; require explicit acceptance and preserve successful plugin installation if the RTK step fails.

### Changed

- Reconcile affected skills, commands, documentation, and tests after an RTK internet update in the Efficiency source checkout, including when RTK is already current. Preserve installed plugin packages and user-owned global configuration.
- Document version-appropriate Cursor and Codex integration, including native Codex hooks, while distinguishing configuration, processor results, actual host rewriting, native approvals, tracking, and output quality.
- Extend the packaged release-install verifier with isolated RTK, Homebrew, and Cargo processes, first-installation prerequisites, failure boundaries, and retained CLI evidence.

### Fixed

- Preserve Cargo's invocation path through rustup symlinks while using canonical paths for ownership checks, so both first installation and updates reach the Cargo proxy correctly.
- Retain Homebrew preference when the official RTK tap is missing. Preview and apply tap preparation separately, then recheck the formula and preview installation without switching managers or installing a mismatched version.

## 3.6.0

### Changed

- Write durable agent instructions and new code in English from the always-applied guidance, including comments and names. Replies stay in the user's language. Domain terms, user-facing product copy, and user-facing error messages stay in their original language, and existing external identifiers stay exact.

## 3.5.0

### Changed

- Narrow Efficiency selection to reviews, simplification, task or verification effort, and change summaries. Load the design reference only for a review, a simplification, or a code or design change requested through that skill.
- Add a short code core to the shared always-applied guidance: reuse what exists, build only what the requirement needs, stay in scope, and preserve behavior. It applies in Cursor and in configured Codex guidance without loading the Efficiency skill.
- Route ordinary debugging, verification, repeated-work, and new-abstraction decisions from that guidance to the matching Efficiency reference, applied silently. Shrink the `efficiency` skill to a short router and move its task-economy phases, scope selection, code checks, and review result format into references.
- Load the DDEV filter reference only for a `ddev` command, and read the human communication contract once per task.
- Treat the installed RTK command surface as authoritative, with 0.44.2 recorded as the verified Codex baseline. Leave generated `RTK.md` setup and verification sections to `rtk init`.
- Keep an authorized debugging fix on its existing approval, and recommend a separate install-verifier review only when one is requested or a specific risk remains.
- Cover every independent material verification risk with the smallest sufficient set of facts.
- Run plugin validation once during a full local deployment.

## 3.4.3

### Changed

- Add advisory test-surface cues to weak verification theater: authoring questions and junk-pattern evidence for tests in an authorized change or an explicit simplicity review, without a new skill, deletion mandate, or coverage target.

## 3.4.2

- Add advisory generated-code smell signals to explicit design and code simplicity reviews. They cover branching load, file cohesion, dead or redundant surface, type and error escape hatches, and weak verification theater, and stay evidence cues without numeric gates or extra tools.

## 3.4.1

- Consolidate installation, usage, development, and recovery documentation; remove the redundant migration guide from plugin packages.
- Make release installation and updates directly accessible in the README and installation guide, with separate manual steps and agent prompts using the existing update skill.

## 3.4.0

- Sharpen all six skill descriptions, Cursor command summaries, and explicit independent-audit triggers; separate context, RTK, code, and communication branches while retaining implicit skill selection.
- Generate a Codex-only root `AGENTS.md` from the existing response guidance. The optional setup now manages an explicit global reference to the verified stable installation, with legacy inline migration, no-op updates, conflict handling, and removal. Installation and deployment still leave global instructions unchanged.
- Extend native smoke procedures with German and English selection cases and Codex reference lifecycle checks. Repository checks do not establish native selection or activation.

## 3.3.3

- Run local CLI subprocess tests with an isolated test context and protect repository and snapshot sources from overlapping build output, including temporary checkouts.
- Build and validate local deployment targets once; retain regression suites in the complete release check. Consolidate local deployment instructions and remove unused fields and duplicated release helpers.

- Share Codex marketplace handling and complete cache verification between release installation and local deployment. Preserve existing marketplace names, reject conflicting sources, and report native recovery uncertainty after failed deployment.
- Preserve local deployment migration from existing source symlinks, including checkouts with linked development dependencies, untouched link targets and restoration of the original links after failure.
- Stop the manual shell checksum procedure immediately when either download fails verification.
- Keep all three plugin targets while excluding development documentation, historical receipts and unused artwork from installable bundles. Remove the unsupported npm package path, unused guidance helper and obsolete Codex source fallback.
- Consolidate component lists and repeated instructions; replace wording-coupled policy checks with focused contracts and add deployment CLI and checksum regression coverage.

## 3.3.2

- Removed trailing blank lines from development, migration, and usage documentation.

## 3.3.1

### Changed

- Extended conditional debugging guidance to question shared premises after repeated failed fixes, including during authorized coding tasks, while preserving assessment-only and scope boundaries.
- Clarified independent test expectations and contract-based test retention, and made context pruning account for affected loading paths and separate inventory from task-context measurements.
- Removed repeated task-selection and output guidance from the Efficiency entrypoint and Cursor wrapper while retaining shared contracts and native controls.

- Made the README easier to get started with: a concrete example, a copyable first-installation request, and three starter prompts. Detailed usage, development, and migration guidance now has dedicated linked pages.
- Aligned plugin descriptions around simpler solutions, useful context, and clear communication, with task-based starter prompts and updated discovery keywords. Names, namespaces, and skill selection rules are unchanged.
- Refreshed the Efficiency icon and added light, monochrome, and share artwork variants for a consistent visual introduction.

## 3.3.0

- Added `install-new-release-from-repo` for verified stable-release installation and updates in the invoking Cursor or Codex harness, with retained backups and separate activation reporting.
- Added a self-contained release installer, first-installation instructions, and an isolated repository verifier for first install, update, and recovery.

## 3.2.1

- Clarified YAGNI removal evidence, KISS evaluation across affected call chains, and DRY consolidation criteria while preserving necessary checks at trust boundaries.

## 3.2.0

- Added automatic semantic-version selection and consistent version preparation to the explicit release skill and Cursor command, preserving exact retries and verifying completed historical releases before selecting a new version.

- Strengthened existing guidance for shared failure causes, interface contracts and state scope, task completion, diagnostic hypotheses, direct verification, repeatable tools, clear communication, and comparative RTK evidence.
- Kept documentation packaging explicit across all three plugin targets and npm.

## 3.1.0

### Added

- Added Evidence-Guided Simplicity to the existing `efficiency` skill: a quiet, early-exit ladder that prefers omission, project reuse, standard or native capabilities, suitable installed dependencies, and only then the smallest local implementation.
- Added operational YAGNI, KISS, and DRY guidance that targets speculative scope, independent concepts, trace and state burden, and duplicated authority without equating shorter code or repeated syntax with better design.

### Changed

- Front-loaded coding, refactoring, and technical-design discovery so relevant work can select the existing skill implicitly while keeping the full bounded challenge explicit or risk-triggered and non-recursive.
- Made Evidence-Guided Simplicity the primary qualitative benefit in the README and all three plugin manifests without adding components, dependencies, modes, hooks, MCP servers, or quantitative claims.
- Documented the exclusion of line-count optimization, one-liner priority, intensity modes, and fixed-test policies.

## 3.0.0

### Breaking

- Renamed the Cursor commands `/optimize-context`, `/create-rtk-filter`, and `/setup-rtk` to `/context-optimization`, `/rtk-filter-design`, and `/rtk-setup` so each portable workflow has one canonical name; no compatibility aliases remain.

### Added

- Added one explicit repository-local `$release-plugin`, `/release-plugin`, and `release:plugin` journey for deterministic, checksum- and provenance-backed Cursor and Codex GitHub Release assets without publishing during implementation.
- Added a verified GitHub Release installation guide for Cursor and Codex with update, rollback, Marketplace, reload, and fresh-task activation boundaries.
- Added one shared RTK evidence contract that separates execution coverage, estimated shell-output reduction, contributor concentration, and unverified whole-task net effect without persisting machine-specific gain totals.
- Added one shared human communication contract for all four portable workflows, with outcome-first explanations, practical meaning, evidence status, and useful next actions for mixed technical knowledge.
- Added conditional, project-convention-first guidance for verifiable commit messages, pull request descriptions, release notes, and change summaries.
- Added one bounded design-and-code simplicity challenge that identifies the root complexity decision, compares the smallest viable alternative, and accepts an already-proportionate design without forcing a finding.
- Added conditional agent-document guidance for precise context pointers, progressive disclosure, single-source instructions, and observable completion criteria.
- Added advisory debugging-feedback guidance that favors a focused, fast, deterministic loop without granting diagnosis, instrumentation, test, fix, delegation, or artifact authority.
- Added conditional verification-economy guidance for at most two risk-bearing facts, the cheapest adequate direct evidence, explicit proxy and live-evidence boundaries, and proportionate verifiable units.
- Added conditional repeatable-work guidance that weighs direct edits against deterministic, safely rerunnable tooling without granting test, check, script, tool, file, artifact, delegation, server, deployment, live-access, or scope-expansion authority.

### Changed

- Prepared all manifests, package metadata, migration guidance, and current smoke documentation for version 3.0.0 while leaving historical release receipts unchanged.
- Strengthened RTK filter guidance to require semantic equivalence for complete exact paths, material ordering, explicit truncation, exit status, warnings, and machine-consumed or piped output before recommending a filter.
- Aligned the Cursor response rule and canonical Codex guidance around understandable, actionable communication without a fixed response template or loss of technical evidence.
- Added an internal plain-language restatement behavior that rewrites only the last response without new analysis or claims and without a separate restatement skill, plus purpose-led writing for existing responses and change communication without expanding into documentation or RFC workflows.
- Extended the one bounded simplicity challenge with trace-depth and hidden-state reader load, subtraction before addition, and safe encoding of comment constraints.
- Kept both optional auditors read-only and model-inheriting while applying the shared communication contract and the focused change contract when relevant.
- Documented agent-document design, design simplicity, debugging economy, verification, repeatable work, and communication using original project-specific wording.
- Extended policy and generated-target checks with exact Cursor command-to-skill name parity and byte-identical shared-skill projections without changing dependencies or component counts.
- Clarified bounded restatement evidence: Cursor checks a supplied baseline, while Codex combines a preceding-response restatement with setup status; neither proves exclusive restatement-only behavior without a separately approved extra model invocation.

## 2.2.0 - 2026-08-11

### Added

- Added a deterministic Agent Plugins 1.0.0 target alongside the existing Cursor and Codex targets, with a root `plugin.json` and exactly four portable skills.
- Vendored the pinned Agent Plugins manifest schema from commit `bd383552095128f6effe895b9257cfd580a6d179` and recorded its SHA-256 provenance and Working Draft status.
- Added strict Agent Skills frontmatter, immediate discovery, regular-file, path-containment, target-isolation, schema-drift, and package-surface regression gates.
- Added a separate deferred runtime-smoke procedure for testing the standard target in a compatible client under explicit host and cost approval.

### Changed

- Built three deterministic targets from one repository while keeping local deployment limited to Cursor and Codex.
- Moved the Codex-only `response-simplicity-setup` source under `adapters/codex/skills` and project it into the generated Codex root `skills/`, while keeping `.codex-plugin` manifest-only and the portable core at four skills.
- Aligned portable, Cursor, Codex, package, and lockfile metadata at version 2.2.0 and added root `plugin.json` to the positive npm allowlist.
- Separated format conformance, built-bundle evidence, native installation, fresh runtime observation, and publication status in release documentation.
- Separated source link checking from ignored `.build` state and added direct link validation for every generated target.
- Added conservative generic fallbacks for host-sensitive portable workflows on other Agent Plugins clients.

### Security

- Kept MCP servers, extensions, hooks, apps, telemetry, automatic host configuration, and standard-target deployment outside the portable bundle and deployment flow.

## 2.1.0 - 2026-08-03

### Added

- Added a Codex manifest and dual-target release validation while keeping one repository and one shared skill core.
- Added the Codex-only `response-simplicity-setup` skill, canonical shared guidance, and a status-only helper with temporary-fixture tests for safe marked-block management.
- Added shared auditor-policy references and a separate Codex runtime smoke procedure.

### Changed

- Declared exactly four shared skills in the Cursor manifest while Codex discovers those four plus `response-simplicity-setup`.
- Made `efficiency`, `context-optimization`, `rtk-filter-design`, and `rtk-setup` host-neutral with distinct Cursor and Codex evidence contracts.
- Reduced the two Cursor auditors to read-only host adapters over the shared policies; Codex independent review remains explicit, bounded, inherited, and optional.
- Added version alignment across both manifests, package metadata, and the lockfile.
- Extended `response-simplicity`, `/efficiency`, and `efficiency-auditor` with evidence-based output utility checks for low-value generated output without adding a style detector or new component.
- Added an opt-in code-simplicity focus to `/efficiency` and `efficiency-auditor` for scoped reviews and explicitly requested behavior-preserving improvements without adding a component.

### Security

- Kept apps, MCP servers, plugin hooks, telemetry, automatic Codex delegation, global instruction mutation, and machine marketplace state outside the plugin bundle.

## 2.0.0 - 2026-08-01

### Added

- Added `/efficiency` and the matching `efficiency` skill for before-work budgets, in-progress adjustments, and after-work reviews.
- Added byte-for-byte provenance for the vendored Cursor manifest schema and a reproducible live Cursor smoke procedure.

### Changed

- Expanded `efficiency-auditor` to review either task economy or context reductions.
- Made component validation follow the manifest's declared paths and globs, including rules and symlink boundaries.
- Separated official Cursor structure validation from repository-specific release policy.
- Reduced wording-coupled tests and added negative coverage for manifest discovery, rules, globs, and path safety.
- Updated local installation guidance to use public HTTPS by default.
- Retained the minimal always-on `response-simplicity` rule with flexible clarity principles and protected technical content.

### Removed

- Removed `/budget-efficiency`, `/review-efficiency`, `efficiency-budget`, and `efficiency-review`; use `/efficiency` instead.
- Removed `context-change-auditor`; use `efficiency-auditor` with a context focus instead.

## 1.0.1 - 2026-07-27

### Added

- Restored the repository README, changelog, development package metadata, release checklist, manifest validator, and structural behavior tests.
- Added explicit manifest paths for commands, skills, and agents.

### Changed

- Marked all auditor agents as read-only.
- Strengthened RTK setup guidance around binary identification, dry-runs, verification, and uninstall previews.
- Raised the locally verified native Cursor hook baseline to RTK 0.44.0 and documented distinct `allow` and `ask` verification paths.
- Clarified that Cursor-hook use of custom TOML filters requires RTK 0.44.0 or newer and renewed trust after filter changes.
- Rebuilt the release gate around the focused 1.0 component set.

## 1.0.0 - 2026-07-16

### Added

- Five focused opt-in commands and matching skills for RTK setup, RTK filter design, efficiency budgets, context optimization, and efficiency review.
- Three optional auditors for RTK filters, context changes, and task efficiency.
- Project filter references for safe filter structure and DDEV command surfaces.

### Changed

- Refocused the plugin on lightweight Cursor-native helpers with no recurring always-on context.
- Simplified workflows to use Cursor's native intent, planning, approval, and agent behavior.

### Removed

- Custom approval state machines, fixed delegation thresholds, session-compaction workflows, and always-on rules from the 0.x design.

## 0.5.0 - 2026-07-10

### Added

- Semantic-density guidance and explicit session-compaction workflows.
- Cost budgets, context optimization, RTK filter creation, and evidence-based efficiency review.
- Manifest, frontmatter, policy, link, and context-budget validation.

## 0.4.0 - 2026-07-10

### Added

- Project-scoped RTK snapshots, threshold-based reviewers, and a manual Cursor release gate.
- Vendored official Cursor manifest schema validation and Node test fixtures.

## 0.3.0

- Added project RTK filters and context usage optimization workflows.
