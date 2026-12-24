# Developing Efficiency

[Back to Efficiency](../README.md)

Use this guide to change the plugin, check your work, and try a development build in Grok Build, Codex, or OpenCode. If you only want to use Efficiency, follow the [release installation guide](installation.md).

The normal development loop is: edit the source, run the repository checks, and deploy to your app when you want to try the result. Keep the Git checkout separate from installed plugin copies; deployment replaces those copies.

- [Set up a checkout](#set-up-a-checkout)
- [Check a change](#check-a-change)
- [Understand the three packages](#three-deterministic-targets)
- [Try local changes in your app](#try-local-changes-in-your-app)
- [Prepare a release or runtime check](#release-and-runtime-verification)

## Set up a checkout

Install Git, Node.js 22 or newer, and npm. To try a local build, you also need Grok Build desktop or the Codex CLI with plugin support, depending on which app you want to use. Grok Build was formerly Cursor. Its local plugin directory is still `~/.cursor/plugins/local`.

```bash
mkdir -p ~/src/geldmacher-plugins
git clone https://github.com/geldmacher/efficiency.git ~/src/geldmacher-plugins/efficiency
cd ~/src/geldmacher-plugins/efficiency
npm ci
```

If you already have a checkout, use it instead and run `npm ci` from its repository root.

## Check a change

From the repository root, run:

```bash
npm run release-check
git diff --check
```

`release-check` builds temporary packages and checks manifests, skill discovery, file paths, version alignment, links, policy contracts, and regression tests. `git diff --check` catches whitespace errors. Neither command installs or publishes the plugin.

For example, after changing `docs/installation.md`, the package check confirms that the guide is included in each package and its local file links resolve. It does not establish that a new user understands the instructions; that still needs a content review or user feedback.

The following results answer different questions:

| Check | What a passing result establishes |
| --- | --- |
| `npm run release-check` | Repository checks and package validation passed. |
| `npm run deploy:status` reports `current: true` for the selected app | The reported installed files, marketplace state, and cache match the checked local build. |
| A check in a new or reloaded app session | The selected app can discover and run the plugin behavior exercised there. |
| A completed release with downloaded read-back | The published assets match the release output. |

Run a live app check when it is part of the assignment and needed for the changed behavior. See [release and runtime verification](#release-and-runtime-verification) for the separate procedures.

### Check the context budget

Run `npm run measure:context` to build temporary packages and list each scenario's files, text length, estimated tokens and limit. The release check uses the same temporary build for validation and measurement. No installation or model call is involved.

The base is the Grok Build rule including frontmatter, the optional Codex guidance, or zero when neither applies. Each file counts once per scenario. The estimates exclude discovery metadata, command wrappers, other instructions and tool output.

Measure each conditional read separately. Compare a test edit (`testChanges`), a simple design decision (`quickDesign`) and a change requiring both (`quickDesignWithTests`). Material risk adds the full comparison to the quick check (`designRisk`). Both explicit review scenarios include tests in scope and count the skill, human communication, quick check, full comparison and test guidance.

Each file contributes its JavaScript string length divided by four, rounded up. These estimates describe a fixed reading scenario. Use [runtime probes](runtime-smoke.md#task-selection-cases) to observe actual reads. Provider usage and billing require separate evidence.

The [limits](../scripts/context-limits.json) use the largest measured target per scenario plus 10%, rounded up to the next hundred. The check warns at 90% and fails above the limit or on missing or empty documents. It never raises limits. When changing a loading condition, check the scenario list in [the measurement script](../scripts/measure-context.mjs) and compare the affected behavior before revising a budget.

## Four deterministic targets

A **target** is a package prepared for one plugin format. `npm run build:targets` creates four separate, reproducible packages under `.build/plugins`:

| Target | Output | Surface |
| --- | --- | --- |
| Agent Plugins v1 | `.build/plugins/agent-plugins/geldmacher-efficiency` | Root `plugin.json` and exactly seven portable skills |
| Grok Build desktop (`cursor`) | `.build/plugins/cursor/geldmacher-efficiency` | `.cursor-plugin/plugin.json`, seven skills, commands, agents, and rule |
| Codex | `.build/plugins/codex/geldmacher-efficiency` | Codex manifest, seven portable skills, the Codex-only setup skill, and generated response `AGENTS.md` |
| OpenCode 2.1.2 | `.build/plugins/opencode/geldmacher-efficiency` | OpenCode manifest, the same seven skills, and one generated command per skill |

Each installable package contains only runtime components, `LICENSE`, `docs/installation.md` (referenced by `efficiency-install-release`), and manifest-referenced `assets/logo.svg` in Grok Build and Codex; colocated `*.test.*` files, repository documentation (`README.md`, `CHANGELOG.md`, `docs/usage.md`), development guides, runtime procedures, historical receipts, and other artwork remain in this repository. The vendored Agent Plugins schema is included only in the portable target. npm is development tooling, not a supported distribution package.

### Why the packages differ

The portable manifest targets the Agent Plugins 1.0.0 Working Draft pinned in the [vendored schema](../schemas/agent-plugins/1.0.0/plugin.schema.json). It has no MCP server, extensions, commands, agents, rules, or hooks. Native bundles intentionally omit root `plugin.json` so manifest selection stays unambiguous.

The Codex manifest uses the documented `./skills/` root and `.codex-plugin` contains only `plugin.json`. The Codex-only setup skill is maintained under `adapters/codex/skills` in the repository and projected into the generated Codex bundle as `skills/response-simplicity-setup`; it never enters the Agent Plugins, Grok Build, or OpenCode targets.

The OpenCode manifest sets `opencodeCompatibility` to `2.1.2` and discovers `./skills/`. Its command files are generated from the skill descriptions. They load the skill by id and do not copy the Grok Build command text. The package does not contain `CLAUDE.md`, `AGENTS.md`, or the Codex response guidance.

Grok Build and OpenCode keep `disable-model-invocation: true` on `rtk-update`. The Agent Plugins bundle removes that field so those skills stay within the Agent Skills frontmatter set. The Codex bundle removes it as well: Codex does not honor the field, and these skills do not ship `agents/openai.yaml`.

The builder copies the setup skill's canonical response reference to the Codex package's root `AGENTS.md`. Built-target validation rejects missing or changed guidance and leakage into the other targets; the policy contract keeps its text equal to Grok Build's response rule. This generated file contains only the shared guidance for responses and code changes, with no automatic skill loading. Its global reference is configured separately through the setup skill and targets the stable installed source, never `.build` or a versioned cache. See [optional response guidance](installation.md#optional-codex-response-guidance).

On Agent Plugins clients other than Grok Build or Codex, the portable skills use conservative host-neutral behavior. They inspect only documented context or RTK integration surfaces, report unknown host integration as unverified, and do not assume Grok Build's Cursor hook events or Codex guidance paths.

## Try local changes in your app

Build and deploy from the Git checkout. Do not clone into `~/.cursor/plugins/local` or `~/.codex/plugins`; these directories hold managed copies that deployment replaces.

### Preview and install

Choose one host or deploy all of them:

| Target | Preview without changing host state | Install or update |
| --- | --- | --- |
| Grok Build desktop (`--cursor-only`) | `npm run deploy:local -- --dry-run --cursor-only` | `npm run deploy:local -- --cursor-only` |
| Codex only | `npm run deploy:local -- --dry-run --codex-only` | `npm run deploy:local -- --codex-only` |
| OpenCode only | `npm run deploy:local -- --dry-run --opencode-only` | `npm run deploy:local -- --opencode-only` |
| Grok Build, Codex, and OpenCode | `npm run deploy:local -- --dry-run` | `npm run deploy:local` |

Append `--full` to an install command to build the targets and then run the complete repository `release-check` before deployment. Plugin validation runs once, inside that release check. Inspect the current installed state with `npm run deploy:status`; add `--cursor-only` or `--codex-only` to limit that check to one host.

The deploy command builds and validates all four deterministic bundles, then atomically replaces only the selected Grok Build, Codex, and OpenCode copies. There is no Agent Plugins deploy flag; `.build/plugins/agent-plugins/geldmacher-efficiency` is a conformance, package, and client-integration output. `--cursor-only` selects the Grok Build desktop host. The flag name and directory stay `cursor`.

- Grok Build: `~/.cursor/plugins/local/geldmacher-efficiency`
- Codex source: `~/.codex/plugins/geldmacher-efficiency`
- OpenCode package: `~/.config/opencode/geldmacher-efficiency`

For the shared OpenCode files, follow the [installation procedure](installation.md#opencode). This applies to `~/.config/opencode/opencode.json` and to files under `~/.config/opencode/commands/`. Deploy keeps the original bytes of those shared files in memory only. If a write in the same run fails, it rewrites them from that memory and does not copy them to disk. A failure after a plugin directory is replaced stops and reports; the previous directory is not retained. `npm run deploy:uninstall` removes only Efficiency's skills entries, its own command files, and its OpenCode package. A second deploy or uninstall that changes nothing does not write. A custom `OPENCODE_CONFIG_DIR` or `XDG_CONFIG_HOME` that points elsewhere is rejected. `opencode.jsonc` is left unchanged.

Every installed copy contains a `.local-deploy.json` receipt with its content-derived local version, Git revision, dirty status, source path, and deployment time. Dirty checkouts are allowed and explicitly recorded. For Codex, the command preserves the existing personal Marketplace name and unrelated entries; a new Marketplace is named `geldmacher-personal`. It checks the Marketplace root, installs with `codex plugin add geldmacher-efficiency@<marketplace-name> --json`, and verifies the complete cache against the selected source. Conflicting sources stop the deployment. Do not delete Codex caches manually.

After installation or an update, reload Grok Build, or run Developer: Reload Window, before testing its plugin surface, start a new Codex task before testing Codex discovery, and start a new OpenCode session before testing OpenCode discovery. The deploy command does not restart any host. See the [Grok Build plugin documentation](https://docs.grok.com/build/agents-window/plugins), OpenAI's [local plugin documentation](https://developers.openai.com/plugins/build/plugins), and the [OpenCode 2.1 skills guide](https://opencode.ai/v2/docs/skills/).

### Migrating legacy source links

Local deployment supports migrating an existing source symlink to a physical copy. Check the old plugin's identity and Codex source/Marketplace conflicts, then treat the linked source as requiring migration. Do not recursively validate the linked checkout as an installation package: development files and linked or missing dependencies may be present. Fully validate the new generated copy and installed cache. This migration behavior belongs to local deployment; release installation continues to reject symlink destinations.

Replace only the managed link entries. Preserve the linked checkout and dependency targets. A failure before the swap leaves those links in place. A failure after the swap leaves the new physical copy in place and does not restore the link; recover by reinstalling the current GitHub release. When changing shared validation, retain the [local CLI coverage](../tests/local-plugin-deploy-cli.test.mjs) for preview, migration, a clean reinstall, and unchanged link targets, and the [installation-state checks](../tests/codex-installation-state.test.mjs) for identity and source conflicts.

### Update from the origin repository

First protect any local work, then fast-forward the checkout and redeploy:

```bash
cd ~/src/geldmacher-plugins/efficiency
git status --short
git fetch origin
git pull --ff-only
npm ci
npm run deploy:local -- --dry-run
npm run deploy:local
npm run deploy:status
```

Inspect a dirty status before pulling; commit or stash intentional local changes rather than discarding them. `git pull --ff-only` refuses a divergent history instead of creating an implicit merge. `npm ci` synchronizes dependencies with the updated lockfile. The last three commands above update Grok Build, Codex, and OpenCode; use `--cursor-only`, `--codex-only`, or `--opencode-only` when only one host is installed. `--cursor-only` is the Grok Build desktop host. A failed native operation leaves cache recovery explicitly unverified even when the previous source was restored. Inspect the error report before retrying. An unchanged bundle with a matching native cache is a verified no-op; changed content receives a new host-specific local version and replaces the previous copy transactionally.

## Release and runtime verification

Source link checks exclude ignored `.build` output; each newly generated package is checked directly for local file links. Live app behavior needs separate observation.

The bounded Grok Build smoke can check a supplied baseline restatement without an extra model call, but it leaves binding to the immediately preceding assistant response unverified unless that call is separately approved. The three-invocation Codex smoke separates implicit simplicity selection, RTK setup, and optional response-guidance evidence; exclusive restatement-only behavior still requires a separately approved additional call.

Before a release, complete the [release checklist](release-checklist.md). Runtime checks remain separate: [Agent Plugins runtime smoke](agent-plugins-runtime-smoke.md), [Grok Build runtime smoke](runtime-smoke.md), and [Codex runtime smoke](codex-runtime-smoke.md).

### Publishing a release

Repository maintainers may explicitly invoke `$release-plugin` in Codex or `/release-plugin` in Grok Build. That single no-argument journey selects a semantic version from the actual changes, prepares consistent manifests and package metadata, runs the complete gate, may create one bounded release commit, creates a lightweight version tag, atomically pushes `main` and the tag, publishes the Grok Build (`cursor`), Codex, and OpenCode archives, and verifies downloaded bytes. It reuses a suitable prepared version and resumes an exact incomplete release without bumping again. It never deploys or installs the plugin, restarts a host, overwrites an existing release, or repairs mixed remote state.

### CLI and build regression boundaries

When a test launches another Node test runner, clear inherited `NODE_TEST_CONTEXT` and keep warnings visible: a nested run can otherwise be skipped with exit code 0. Retain the [CLI test's execution sentinel](../tests/local-plugin-deploy-cli.test.mjs), which runs an intentionally failing test in the same subprocess environment and checks both its error text and failure status. Exercise `--full` outside the test suite so its release check does not recursively invoke that suite.

Before a builder deletes or writes output, compare canonical paths against both its repository and any supplied snapshot source. Reject output at, inside, or above either source; only the builder repository's managed `.build/plugins` is exempt. A checkout under the temporary directory needs the same protection as any other checkout. Retain [source-boundary coverage](../tests/plugin-targets.test.mjs) for unchanged files and directories after rejection, path aliases, and successful builds into separate temporary output.
