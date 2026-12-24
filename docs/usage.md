# Using Efficiency

[Back to Efficiency](../README.md) · [Installation](installation.md)

Efficiency helps your coding agent choose simpler solutions, maintain useful instructions, and explain its work clearly. After [installation and activation](installation.md#finish-installation), use the following everyday approach.

## Recommended everyday use

Give your agent an ordinary task with a clear goal and scope. Grok Build's short rule accompanies that work automatically. In Codex, equivalent guidance across projects needs the [optional persistent setup](#make-clear-responses-a-lasting-preference); the skills work without it.

Call a skill when you want a focused review, assessment, or change text. A **skill** is a set of instructions for a particular task. You do not need to request an extra efficiency review or report for every change. Complete all agreed requirements and required checks; stop optional refinement when it would no longer materially improve the result.

| I want to… | Read this example | Skill |
| --- | --- | --- |
| Complete an ordinary development task | Describe the required change and scope as usual | No extra skill needed |
| Review or simplify code | [Review a change](#review-or-simplify-code) | `efficiency` |
| Choose useful checks without unnecessary work | [Plan verification](#choose-what-to-check) | `efficiency` |
| Improve a bug investigation or repeated work | [Keep work focused](#keep-debugging-and-repeated-work-focused) | `efficiency` |
| Remove duplicated agent instructions | [Improve context](#improve-agent-instructions) | `context-optimization` |
| Audit leftovers, merged branches, disk hogs, or stale artifacts | [Clean up projects](#clean-up-workspace-leftovers-and-repository-hygiene) | `project-cleanup` |
| Explain a change clearly | [Write a change summary](#explain-a-change-clearly) | `efficiency` |
| Reduce noisy terminal output | [Use RTK](#reduce-terminal-output-with-rtk-optional) | `rtk-setup`, `rtk-update`, `rtk-filter-design` |
| Make concise responses and simple code changes a lasting preference | [Set up persistent guidance](#make-clear-responses-a-lasting-preference) | `response-simplicity-setup` in Codex |

## Select a skill

In **Grok Build**, type `/` followed by the skill name. In **Codex**, use `$geldmacher-efficiency:` followed by the skill name. In **OpenCode 2.1.2**, type `@` or `/` followed by the skill name. Each core example below includes the complete request for Grok Build and Codex; use the same words with `@name` or `/name` in OpenCode.

Natural-language requests such as “Review this refactor for complexity” or “Find duplicated instructions in AGENTS.md” can also select the matching skill. Selection depends on your app and the task. Name the skill explicitly when you want to make your choice clear.

On Grok Build and OpenCode, `efficiency-install-release` and `rtk-update` load only when you invoke them by name. Codex still selects them from the request, because Codex does not read `disable-model-invocation`.

## Review or simplify code

**When:** a change is difficult to follow, adds new abstractions, or seems larger than the requirement needs.

**Grok Build:**

```text
/efficiency Review my current changes. Can we meet the requirement with fewer concepts or reuse something already in this project?
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Review my current changes. Can we meet the requirement with fewer concepts or reuse something already in this project?
```

**Result:** recommendations tied to the requirement and the code: what adds unnecessary complexity, what a simpler alternative would be, and which behavior must be checked before changing it. The review can also conclude that the current design is appropriate. Files stay unchanged.

**Example:** A change adds a configurable formatter registry for one date format. The project already has a date helper. A useful recommendation is to reuse the helper after checking timezone and invalid-input behavior. An adapter that hides necessary transaction recovery may still be worth keeping, even if it has only one implementation.

These are illustrative examples, not recorded agent results or benchmarks.

You can name a file or provide a design proposal. Without an explicit code scope, Efficiency uses the current Git changes, including staged, unstaged, and untracked files. If there are none, it asks what to review.

**Next:** choose a recommendation and request its implementation with a concrete scope. For the formatter example above:

**Grok Build:**

```text
/efficiency Replace the new formatter registry in this diff with the existing date helper. Preserve timezone and invalid-input behavior, and verify those cases.
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Replace the new formatter registry in this diff with the existing date helper. Preserve timezone and invalid-input behavior, and verify those cases.
```

This requests the selected change and its verification. It does not authorize unrelated cleanup, commits, or delivery.

## Choose what to check

**When:** you need to decide which evidence would show that a proposed or completed change works.

**Grok Build:**

```text
/efficiency What should we check for this date-formatting change? Explain which behavior each check would verify.
```

**Codex:**

```text
$geldmacher-efficiency:efficiency What should we check for this date-formatting change? Explain which behavior each check would verify.
```

**Result:** a verification recommendation covering every independent material risk in scope with the smallest set of facts and the least costly adequate checks, alongside required project checks. It explains what the evidence would prove and what would remain unknown. This request does not start tests, servers, or live checks.

**Example:** For a date helper, a focused check of timezone boundaries and invalid input may answer the main correctness questions. If the claim is that the date is readable in a browser, a unit test cannot establish that; an inspection of the rendered result is still needed.

**Next:** ask the agent to run the selected checks as part of your implementation or verification assignment.

## Keep debugging and repeated work focused

Use these assessments to decide where to spend effort during an existing assignment.

### When attempted fixes leave the same failure

**When:** attempted fixes have not explained or resolved a failure.

**Grok Build:**

```text
/efficiency Review this investigation. Which observation would help distinguish
the remaining explanations for the failure?
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Review this investigation. Which observation would help distinguish
the remaining explanations for the failure?
```

**Result:** a focused next check, including whether the failed fixes share an untested assumption. The assessment gives advice; it does not diagnose or fix the code by itself.

**Next:** request the proposed investigation step within the debugging assignment, then use its result to decide on a fix.

### When many files need the same edit

**When:** the same edit is needed across many files and you are considering a script.

**Grok Build:**

```text
/efficiency Should we make these edits directly or write a small script?
Consider reruns and how we will verify the result.
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Should we make these edits directly or write a small script?
Consider reruns and how we will verify the result.
```

**Result:** a comparison of manual effort with the cost of building, checking, and maintaining a tool. This request produces advice and makes no edits.

**Next:** select the approach and ask for the named edits or script, including the agreed verification.

## Improve agent instructions

**When:** project instructions are duplicated, hard to find, or loaded when they are irrelevant. **Context** is the material an agent reads to do its work: project instructions, rules, skills, and tool output.

**Grok Build:**

```text
/context-optimization Review AGENTS.md and this project's rules for duplicated or always-loaded instructions. Suggest a clearer structure without editing files yet.
```

**Codex:**

```text
$geldmacher-efficiency:context-optimization Review AGENTS.md and this project's rules for duplicated or always-loaded instructions. Suggest a clearer structure without editing files yet.
```

**Result:** specific suggestions about what to keep, combine, or load only when needed, with the constraints that must survive the change. Files stay unchanged.

**Example:** If three files repeat the same test command, keep one authoritative instruction and clear references to it. If deployment instructions are long and only matter during a release, keep a short pointer that says exactly when to read them. Required security or approval rules must remain available wherever they apply.

**Example:** An always-on rule is proposed only because an agent keeps repeating a mistake. Prefer a test or lint the repository can run, or a change that removes the need for the instruction. Keep concise guidance when the agent still needs the requirement, even if a check also enforces it.

**Next:** request the selected recommendation and name the affected instructions. For the duplicated-test-instructions example:

**Grok Build:**

```text
/context-optimization Consolidate the duplicated test instructions in AGENTS.md and the project rules. Preserve required checks and make the shared instructions easy to find.
```

**Codex:**

```text
$geldmacher-efficiency:context-optimization Consolidate the duplicated test instructions in AGENTS.md and the project rules. Preserve required checks and make the shared instructions easy to find.
```

This requests that specific consolidation while preserving required checks and applicable approval rules.

## Clean up workspace leftovers and repository hygiene

**When:** local worktrees, merged or closed branches (including squash merges), old logs, non-Git disk hogs (`node_modules`, build caches), stale tests, obsolete or broken agent artifacts, or cross-host instruction contradictions accumulate in a repository, or when running a weekly multi-project Cleaner-Bot audit.

### On-demand single-repository audit

**Grok Build:**

```text
/project-cleanup Inspect this repository for redundant worktrees, merged or closed local and remote branches, old logs, non-Git disk hogs, stale tests, obsolete or broken agent artifacts, and instruction contradictions. Propose findings without deleting anything.
```

**Codex:**

```text
$geldmacher-efficiency:project-cleanup Inspect this repository for cleanup candidates without deleting anything.
```

**OpenCode:**

```text
@project-cleanup Inspect this repository for cleanup candidates without deleting anything.
```

**Result:** a strictly read-only cleanup proposal leading with estimated reclaimable disk space, week-over-week carried-over findings (when a prior snapshot exists), protected items skipped, and structured findings with exact evidence and risk. Default overridable thresholds are `>= 21 days` without activity for stale open PRs/MRs (`triage-only`), `>= 14 days` for old logs, and `>= 50 MB` for standalone non-Git disk hogs.

Cleanup blocks removal of worktrees with uncommitted changes or ignored local data such as `.env`. Only ignored outputs that can be regenerated may be included in an approved worktree removal. Branches with unpushed commits or unverified merge status, open PRs/MRs, default/protected/release branches, and protection-list entries remain protected. Remote deletion is tied to the exact approved commit. If the branch advances, cleanup stops for fresh review and approval.

**Post-merge marking:** after merging a PR or MR, you can record both worktree and branch as a local candidate in `<git-common-dir>/cleanup-candidates.json` (untracked):

```text
/project-cleanup Mark worktree /path/to/wt and branch feat/x as merged (PR #42, squash) for future cleanup.
```

**Next:** approve specific local or merged/closed remote branch deletions so `project-cleanup` re-verifies all hard taboos live immediately before deleting only the approved items. For approved repository-content removals or repairs (stale tests, obsolete agent artifacts, dead references, drifted duplicate mirrors), execute them in a dedicated cleanup branch and pull request with CI proof. Active instruction restructuring hands off to `context-optimization`.

### Weekly Cleaner-Bot audit (multi-project, strictly read-only)

```text
Use `project-cleanup` in weekly read-only mode across active projects:
[list of project paths or repositories].
State directory: <runner-state-dir>.
Apply the protection list, compare against last week's snapshot for value proof,
and propose local cleanups and repo-content cleanup PRs without changing any repository.
```

Cleaner-Bot mode never deletes local or remote items and never opens pull requests autonomously. Weekly snapshots and the cross-project protection list live in runner-owned state outside target repositories (such as Agent Store `internal/cleanup/` or `~/.config/geldmacher-efficiency/project-cleanup/`); optional team-shared repo exclusions live in `.agents/cleanup-ignore.json`.

## Explain a change clearly

**When:** you need a commit message, pull request description, release notes, or a change summary.

**Grok Build:**

```text
/efficiency Draft a pull request description from this diff and the checks we ran. Explain the user-visible change and any remaining verification gaps.
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Draft a pull request description from this diff and the checks we ran. Explain the user-visible change and any remaining verification gaps.
```

**Result:** a draft following project conventions and leading with the result. It distinguishes what the diff changes, what checks actually passed, and what is still unverified. When useful, it includes a compact sketch or existing before/after evidence, rollback difficulty, and affected people or systems. This request drafts text; it does not publish it, start a code review, or inspect RTK.

**Example:** “Invalid dates now show a validation message. The parser tests pass; the browser display has not been checked yet.” This tells a reviewer both what changed and the limit of the evidence.

**Next:** review the draft and use it in your chosen commit or pull request workflow. Any commit or publication needs its own assignment.

For a one-off shorter answer, simply ask “Explain your last answer more simply.” No setup is needed; the rewrite should retain facts, risks, and open questions.

## Make clear responses a lasting preference

- **Grok Build:** the plugin includes a short rule for clear responses and simple, in-scope code changes. It applies automatically. The same rule writes rules, skills, commands, `AGENTS.md`, and new code in English, including comments and names, and keeps replies in the user's language.
- **Codex:** the same global guidance is an optional, separate setup step. Installing the plugin does not configure it; the skills remain usable without it.

**When:** you want the Codex guidance to apply across projects.

**Codex:**

```text
$geldmacher-efficiency:response-simplicity-setup Show the current status and preview setup of persistent response guidance. Do not change configuration.
```

**Result:** the current configuration status and the proposed patch to your global instructions. The preview changes nothing.

**Next:** if you want the setup, approve the displayed patch and request that it be applied, then start a new task. The configured reference remains until removed separately; disabling the plugin does not remove it. See [setup and removal](installation.md#optional-codex-response-guidance).

## Reduce terminal output with RTK (optional)

**RTK (Rust Token Killer)** is a separate tool that condenses command output before the agent reads it. Efficiency can inspect, install or update RTK, verify its integration and create project-specific output filters. You can use all other Efficiency workflows without installing RTK.

**When:** extensive terminal output makes work harder to follow and you want to check whether RTK is available and integrated.

**Grok Build:**

```text
/rtk-setup Check whether RTK is installed and integrated with my app. Report what works and what still needs setup.
```

**Codex:**

```text
$geldmacher-efficiency:rtk-setup Check whether RTK is installed and integrated with my app. Report what works and what still needs setup.
```

**Result:** an assessment of the current state. This inspection changes no configuration. Reducing terminal output alone does not establish lower total task cost; see [what RTK numbers mean](#what-rtk-numbers-mean).

**Next:** if setup is needed, request a preview of the required changes before deciding to apply them. If RTK was updated externally, check its integration as described below.

### Check integration after an external update

**Grok Build:**

```text
/rtk-setup Check RTK integration after the update. Compare the installed version and current upstream guidance with this app's configuration. Inspect setup dry-runs, command rewriting, native approvals, tracking, and output quality. Report the smallest needed changes; do not change configuration.
```

**Codex:**

```text
$geldmacher-efficiency:rtk-setup Check RTK integration after the update. Compare the installed version and current upstream guidance with this app's configuration. Inspect setup dry-runs, command rewriting, native approvals, tracking, and output quality. Report the smallest needed changes; do not change configuration.
```

The update check distinguishes configured hooks, processor results, actual execution in the app, and output quality. Codex can use native hooks or instruction-based integration depending on the installed RTK and active Codex runtime. A terminal test or history entry alone does not prove automatic rewriting in either app.

### Update or configure RTK

To update existing RTK, invoke `/rtk-update` in Grok Build or `$geldmacher-efficiency:rtk-update` in Codex. On Grok Build and OpenCode, that explicit invocation is what loads the skill. Codex can also select it from a matching request. A bare invocation requests the latest official stable release and verification of the existing host integration, including necessary adjustments after a concrete preview. To inspect availability without changes, use `/rtk-update Check whether an update is available; do not change anything.` For a preview, use `/rtk-update Preview the update; do not apply it.`

The update skill stops when RTK is absent and points to `rtk-setup` for first installation. Setup also handles configuration, removal, diagnosis, and integration checks after an external update. Existing `/rtk-setup Update RTK...` requests delegate to `rtk-update`.

Both skills use the same lifecycle helper and integration references. The update procedure previews the identified package-manager command, preserves pins and newer/development installations, and gives instructions for unknown/manual binaries. In this plugin's development checkout, an authorized update also reconciles affected source instructions, even when RTK is already current; read-only and preview requests only report findings. Installed plugin bundles are updated through plugin releases.

Use `rtk-setup` or `rtk-update` separately to inspect and manage RTK. Marketplace updates do not change RTK.

If you request configuration, the skill previews the affected settings before applying the authorized change. Generated `RTK.md` content belongs to `rtk init` and can change between versions. From RTK 1.2.0, full awareness for a host without a hook prefixes external programs and leaves shell builtins and shadowed `env` unprefixed. From RTK 1.3.0, `@RTK.md` in `AGENTS.md` counts only as a whole line, after a leading BOM and surrounding spaces. A mention inside a sentence is not that reference, and init leaves the sentence. `CLAUDE.md` still treats `@RTK.md` as a substring, including a list item. From RTK 1.4.0, bare `rtk init` in an interactive terminal opens guided agent and pipeline menus, while passing an explicit agent flag (`--agent cursor`, `--codex`, `--opencode`) skips those menus; `rtk init` also preserves an existing file's permissions and ACLs when rewriting or backing it up. RTK telemetry stays opt-in: from RTK 1.4.0, opt-in pings send only built-in public names plus aggregate usage counts, and saving telemetry consent edits only `[telemetry]` keys in `config.toml` without overwriting invalid TOML (`RTK_TELEMETRY_DISABLED=1` disables pings and the consent prompt). Setup examples and verification instructions in older versions apply to setup or troubleshooting. Before replacing a file with custom additions, account for needed tracking, environment, and sandbox settings in user-owned configuration or instructions; do not silently lose them or hand-edit the generated file as a durable fix.

For native Codex integration, the skill explains the local RTK hook before asking you to trust it. An authorized setup adds a missing execution status message such as `RTK – Compact terminal output` or, in German, `RTK – Terminalausgaben komprimieren`, while preserving existing custom messages. This message describes the hook while it runs; the trust dialog may still call it "Hook 1". Metadata does not replace Codex's trust review, and changes to the hook definition may require renewed trust. Inspection-only requests leave configuration unchanged. The displayed title and status are verified separately in a local setup; until observed, they remain unverified.

### Filter a recurring noisy command

**Grok Build:**

```text
/rtk-filter-design Review the output of our test command and suggest a filter that keeps failures, warnings, file paths, and the exit status intact.
```

**Codex:**

```text
$geldmacher-efficiency:rtk-filter-design Review the output of our test command and suggest a filter that keeps failures, warnings, file paths, and the exit status intact.
```

This review proposes a filter and leaves files unchanged. To create it, request the selected filter explicitly.

An approved filter must preserve the meaning needed by its reader, including exact paths, important ordering, visible truncation, and output consumed by another program. If that cannot be established, the command should keep its native output. After editing a filter, complete RTK's trust step again before using it.

### What RTK numbers mean

| Evidence | What it tells you |
| --- | --- |
| Command history | Whether a command actually ran through RTK. |
| `rtk gain` | Estimated reduction in shell output within the reported scope. |
| Largest contributors | Which commands account for most of that reduction in absolute terms. |
| Comparable complete task runs | Whether the whole task used fewer provider tokens, cost less, or finished with fewer turns while preserving quality. |

A large `rtk gain` percentage alone does not establish lower total cost. That claim needs comparable runs with the same task, app, model, reasoning effort, and environment, plus provider usage and result-quality evidence. With RTK 1.2.0 or newer, a windowed `rtk read` does not count the unread remainder as savings, and execution-time totals omit passthrough lifetimes. A monthly `rtk cc-economics` figure sums ccusage's per-project rows for that month; it is provider usage, separate from shell-output savings. With RTK 1.2.1 or newer, that history is kept for `tracking.history_days` (90 days when the value is absent, not positive, or the config file does not parse). A terminal `rtk gain` summary may end with one RTK Pro line after a week; the line is not a saving, and a captured or piped summary does not include it. If a tracking migration cannot run, `rtk gain` still shows the history already stored and says on stderr that the tracking database was not upgraded. With RTK 1.3.0 or newer, a history whose rows are all past the headline cap is not empty: the Excluded line names them, and `By Command (unfiltered)` can count more than the headline. `rtk gain --history --format json` reports recall output in `output_accounting`. That cohort is separate from `Saved`. Recall events use the same `tracking.history_days` window. With RTK 1.4.0 or newer, `rtk gain --failures` honors `--project` scoping (tracking schema 5 stores `project_path` on parse failures; earlier rows carry no path).

## Behavior and boundaries

Most skills can be selected explicitly or when relevant to a request. On Grok Build and OpenCode, name `rtk-update` to load it. Only Grok Build's short rule for responses and code changes is always applied; Codex needs the optional global setup for equivalent persistent guidance. That rule routes ordinary debugging, verification, repeated-work, and design decisions to the matching Efficiency reference; the `efficiency` skill itself is a short router for explicit reviews, assessments, and change texts. Specialized instructions load for the task that needs them.

Reviews give recommendations and do not edit files. Implementation stays within the change you requested. Existing project checks and app approvals still apply, and concise answers must retain material evidence, uncertainty, risks, blockers, and validation status. Efficiency adds no custom MCP server, telemetry, or background automation.

If you explicitly ask for an independent second pass, Grok Build provides the read-only `efficiency-auditor` and `rtk-filter-auditor`. Codex can delegate the corresponding review to a subagent using the selected parent model. Auditors do not run automatically.

### How Efficiency chooses a simpler solution

The approach is called **Evidence-Guided Simplicity**: start from what the task requires and what the repository shows, then consider these options in order:

1. Omit work the requirement does not need.
2. Reuse something the project already provides.
3. Use a built-in language or platform feature.
4. Use an installed dependency if it reduces the overall burden.
5. Write the smallest local implementation that meets the requirement.

Three familiar principles guide the choice: build for current needs (**YAGNI**), keep the design easy to understand (**KISS**), and keep each shared rule in one authoritative place (**DRY**). Similar-looking code alone is not a reason to combine two rules that may change independently.

Ordinary coding needs no explicit skill invocation. Grok Build applies the rule automatically. Codex requires the optional setup. The agent reuses what exists, stays in scope and preserves behavior. It reads each matching reference once per task. Separate guidance applies when fixing failures or performance regressions, choosing checks after a change, or repeating the same manual edit across many places.

For a new abstraction, layer or configuration option, the agent starts with the [quick ladder](../skills/efficiency/references/quick-ladder.md). Adding a prefix to a formatter can end there. Conflicting sources of saved state warrant a [fuller comparison](../skills/efficiency/references/design-and-code-simplicity.md) with one smaller alternative. An explicit review or simplification also includes that comparison. The agent explains the choice when it affects the solution, scope or risk, or when you ask. Public interfaces, saved formats, security, accessibility, performance and error recovery stay intact unless your assignment changes them.

The same design checks apply when you ask for an answer without file edits. The agent reads the relevant files from the active plugin package and uses your example directly when it is self-contained. If you ask for code only, the code is the entire reply. For concurrent saves, the design must account for every writer. Keeping an old request format can still allow a server to preserve competing versions and flag conflicts. Keeping blind overwrites cannot guarantee that edits survive.

Before adding or changing a test, the agent answers the [four test questions](../skills/efficiency/references/test-surface.md), even for a small change. For example, a regression test for the formatter needs a specific behavior to protect, a credible failure, a gap in existing coverage and a suitable test boundary. Writing the test alone does not trigger a full design review.

**Example:** A large new TypeScript module adds several `any` casts, an empty `catch`, and two near-identical helpers. A useful recommendation is to narrow the types, surface the error, and keep one helper — without demanding a coverage or mutation score the project does not already enforce. This is an illustrative example, not a recorded result.

### How Efficiency prioritizes effort

Efficiency uses **Pareto prioritization** to focus effort on the work that most advances the agreed goal or reduces material risk, accounting for effort and dependencies. "80/20" is a heuristic: all agreed requirements, required checks, and necessary safeguards still apply, including rare failures with severe consequences. Optional refinement stops when it would no longer materially improve the outcome.

A short task-focus principle applies through the Grok Build rule and configured Codex response guidance. The detailed assessment stays in the Efficiency skill's task-effort branch; ordinary tasks need no extra reference read or separate prioritization report.

**Example:** Several callers fail because of one shared parsing error. Fix the common cause within the agreed scope first, check the affected callers and necessary failure cases, and defer optional cosmetic cleanup. The work is complete only when the agreed behavior and required verification are satisfied.

## Compatibility

| App or component | Support |
| --- | --- |
| Grok Build desktop (formerly Cursor) | Seven skills, matching slash commands, two optional auditors, and the response rule. The host key and install path stay `cursor` and `~/.cursor/plugins/local/geldmacher-efficiency`. |
| Codex with plugin support | The same seven skills, plus `response-simplicity-setup`. |
| OpenCode 2.1.2 (`@opencode/cli`) | The same seven skills, each callable as `@name` or `/name`. No global instruction file and no OpenCode 1.x support. |
| Grok Build Terminal UI (`grok`) | Not a release host. It loads `.grok/plugins/` and `~/.grok/plugins/`. This package does not install there. |
| Other Agent Plugins v1 clients | Seven portable skills; app-specific integration must be verified for that client. The release installer supports Grok Build (`cursor`), Codex, and OpenCode 2.1.2. |
| Development tools | Node.js 22 or newer. See [installation requirements](installation.md#before-you-start). |
| Optional RTK integration | Grok Build desktop still uses RTK's Cursor hook command `rtk hook cursor`. Codex hooks or instructions depend on the installed RTK version. OpenCode uses RTK's separate global plugin (`rtk init -g --opencode`, which also sets up the accompanying agent). Verify the installed RTK version and active host runtime after updates; processor checks alone do not certify live compatibility. Linux deb, rpm, and aarch64 packages from RTK 1.2.0 are static musl builds. From RTK 1.2.1 the OpenCode plugin resolves the `rtk` the spawned shell will run: OpenCode's `PATH` before `RTK_BIN`, then standard install directories, and it appends that directory to the shell `PATH`. |

The seven portable skills are `context-optimization`, `efficiency`, `efficiency-install-release`, `project-cleanup`, `rtk-filter-design`, `rtk-setup`, and `rtk-update` (`efficiency-install-release` and `rtk-update` load only on explicit invocation in Grok Build and OpenCode). Broad version compatibility is not certified; release records state the versions actually tested.

## Troubleshooting

| Problem | Next step |
| --- | --- |
| Skills are missing after installation | Follow [activation and installation checks](installation.md#finish-installation). |
| Codex responses do not follow the persistent guidance | Ask `$geldmacher-efficiency:response-simplicity-setup Check status.` Plugin installation alone does not configure it. |
| `rtk gain` fails | Check that the installed `rtk` is Rust Token Killer; another tool can use the same executable name. |
| Project filters are skipped | Run `rtk verify --require-all`, complete RTK's trust flow, and re-trust after each filter edit. |
| Another Agent Plugins client rejects the package | Check the client's stated v1 support and use the generated `agent-plugins` bundle. Repository checks do not certify every client. |

## Further reading

- [OpenAI Skills documentation](https://learn.chatgpt.com/docs/build-skills)
- [Grok Build skills documentation](https://docs.grok.com/build/agents-window/skills)
- [Codex plugin structure](https://developers.openai.com/codex/build-plugins)
- [Codex AGENTS.md precedence](https://developers.openai.com/codex/guides/agents-md)
- [Grok Build plugin reference](https://docs.grok.com/build/agents-window/reference/plugins)
- [Agent Plugins 1.0.0 specification](https://agent-plugins.org/specification)
- [Agent Skills specification](https://agentskills.io/specification)
- [RTK documentation](https://www.rtk-ai.app/docs/)
