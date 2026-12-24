<img src="assets/logo.svg" alt="Efficiency logo" width="72" height="72">

# Efficiency

**Help your coding agent do useful work with less unnecessary complexity.**

Efficiency is a plugin for **Grok Build (formerly Cursor), Codex, and OpenCode 2.1.2**. It gives your agent guidance to:

- **Keep code easier to maintain:** reuse what your project already provides and avoid abstractions the task does not need.
- **Keep instructions easier to manage:** find duplicated or misplaced guidance in files such as `AGENTS.md`, rules, and skills.
- **Make results easier to act on:** explain what changed, what was checked, and what you need to do next.

[![Latest release](https://img.shields.io/github/v/release/geldmacher/efficiency)](https://github.com/geldmacher/efficiency/releases/latest)
[![Validate](https://github.com/geldmacher/efficiency/actions/workflows/validate.yml/badge.svg)](https://github.com/geldmacher/efficiency/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Quick start

### 1. Install and activate

Install and update `geldmacher-efficiency` from the [Geldmacher Marketplace](https://github.com/geldmacher/marketplace). For direct installation, use the [direct release installer guide](docs/installation.md#install-or-update-with-the-release-skill).

Grok Build desktop still uses the Cursor plugin layout. The release host is `cursor`, the manifest is `.cursor-plugin/plugin.json`, and local development installs to `~/.cursor/plugins/local/geldmacher-efficiency`. Rules, skills, and hook events stay on that layout. The Grok Build Terminal UI (`grok`) is a separate product and is not an install target.

### 2. Choose whether to use the persistent guidance

- **Grok Build:** the plugin's short rule for clear responses and simple, in-scope code changes applies automatically.
- **Codex:** equivalent guidance across projects is an optional, separate setup. Plugin installation alone does not configure it. You can use the skills without this setup.

To check or preview the Codex setup, copy this request:

```text
$geldmacher-efficiency:response-simplicity-setup Show the current status and preview setup of persistent response guidance. Do not change configuration.
```

The preview shows the proposed change to your global instructions. To configure it, approve the displayed patch and request that it be applied, then start a new task. See [setup and removal](docs/installation.md#optional-codex-response-guidance).

### 3. Try a focused review

Open a project with code changes and ask:

**Grok Build:**

```text
/efficiency Review my current changes for unnecessary complexity.
```

**Codex:**

```text
$geldmacher-efficiency:efficiency Review my current changes for unnecessary complexity.
```

**OpenCode:**

```text
@efficiency Review my current changes for unnecessary complexity.
```

`/efficiency` sends the same request. OpenCode lists the skill for automatic selection as well.

You get recommendations tied to the requirement and the code; files stay unchanged. For example, Efficiency may suggest reusing an existing date helper instead of adding a configurable formatter. To make a change, request the selected recommendation and its scope. See [review and implementation examples](docs/usage.md#review-or-simplify-code).

## Recommended everyday use

Give your agent the task you want completed. In Grok Build, or once the optional Codex guidance is configured, the short rule accompanies ordinary work. Call a skill when you need a focused review, assessment, or change text; ordinary tasks need no separate efficiency report.

| Situation | Recommended use |
| --- | --- |
| An ordinary development task | Describe the required change and its scope as usual. |
| A change seems unnecessarily complex | Ask `efficiency` for a [focused review](docs/usage.md#review-or-simplify-code). |
| Effort or useful checks are unclear | Ask `efficiency` to [assess the work](docs/usage.md#keep-debugging-and-repeated-work-focused) or [plan verification](docs/usage.md#choose-what-to-check). |
| Project instructions are hard to follow | Ask `context-optimization` to [review the instructions](docs/usage.md#improve-agent-instructions). |
| Worktrees, old branches, logs, or stale artifacts accumulate | Ask `project-cleanup` for a [read-only cleanup proposal](docs/usage.md#clean-up-workspace-leftovers-and-repository-hygiene). |
| Terminal output is extensive | Optionally ask `rtk-setup` to [check RTK integration](docs/usage.md#reduce-terminal-output-with-rtk-optional). |

The [usage guide](docs/usage.md) has copyable requests for both apps, expected results, and next steps. Efficiency keeps agreed requirements and necessary checks intact. Optional **RTK** reduces terminal output; that alone does not establish lower total task cost.

## Install and update

Install and update this plugin from the [Geldmacher Marketplace](https://github.com/geldmacher/marketplace). Select `geldmacher-efficiency` and follow the steps for your host. For a direct installation or update, follow the [direct release installer guide](docs/installation.md#install-or-update-with-the-release-skill). Older local copies and release installs are not removed automatically; see [Upgrading from older installs](docs/installation.md#upgrading-from-older-installs). Development checkouts use the separate developer deployment workflow.

## Learn more

- [Usage and examples](docs/usage.md)
- [Installation, updates, and recovery](docs/installation.md)
- [Contributing and development](https://github.com/geldmacher/efficiency/blob/main/docs/development.md)
- [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/geldmacher/efficiency/issues)

[MIT](LICENSE) · Built by [Dennis Geldmacher](https://github.com/geldmacher)
