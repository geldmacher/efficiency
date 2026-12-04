# Efficiency for OpenCode

**Help your coding agent do useful work with less unnecessary complexity.**

Efficiency helps your coding agent choose simpler solutions, keep context lean, and communicate clearly in OpenCode 2.1.2.

This package targets [OpenCode 2.1.2](https://opencode.ai/changelog) only (`npm` package `@opencode/cli`). The `opencode-ai` package remains OpenCode 1.x and is not supported. Skill discovery follows the [OpenCode 2.1 skills guide](https://opencode.ai/v2/docs/skills/). Slash commands follow the [commands guide](https://opencode.ai/v2/docs/commands/).

OpenCode configuration and commands are shared. Merge only this plugin's entries and preserve all unrelated settings, skill paths, and commands. Keep originals in memory for recovery within the same run. Uninstall removes only this plugin's entries and package. Roll back by installing an older GitHub release.

## Install and update

Use the [Geldmacher Marketplace](https://github.com/geldmacher/marketplace) when it supports OpenCode, or follow the [verified release ZIP instructions](../../docs/installation.md#manual-installation).

## How skills are selected

OpenCode lists a skill that has a description unless that skill sets `disable-model-invocation: true`. These skills do not set `opencode/autoinvoke` or `opencode/slash`.

`efficiency`, `context-optimization`, `rtk-setup`, and `rtk-filter-design` stay available for automatic selection. `rtk-update` is omitted from that list; invoke them by name.

- Type `@efficiency` to load that skill by id.
- Type `/efficiency` to run the matching command, which loads the same skill.

The same pair works for `context-optimization`, `rtk-setup`, `rtk-filter-design`, and `rtk-update`.

Try a focused review:

> @efficiency Review my current changes for unnecessary complexity.

Files stay unchanged until you ask for a specific change. See [usage examples](../../docs/usage.md).

This package does not install a global instruction file. Cursor's always-applied rule and Codex's optional response guidance are not copied into OpenCode. RTK host integration on OpenCode stays unverified unless that host documents a path; do not apply Cursor or Codex RTK setup to it.
