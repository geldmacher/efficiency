# Repository Content Hygiene

Load this reference when inspecting committed repository files for stale tests, obsolete agent artifacts, dead or broken references, or cross-host instruction contradictions and drifted duplicates.

## Execution contract

- Propose every repository-content finding read-only first with concrete file and line evidence.
- Never commit repository-content cleanup directly to `main` and never bundle it into unrelated feature work.
- After explicit user approval in on-demand mode, execute only approved edits on a **dedicated cleanup branch** and open a **dedicated cleanup pull request** with **CI proof** (all required repository checks, tests, linters, and link checks passing).
- Weekly Cleaner-Bot runs never modify repository files and never open pull requests autonomously.

## 1. Outdated or stale tests

1. Read [test surface](../../efficiency/references/test-surface.md) once per task and use it as the single authoritative rubric for test contract value. Do not duplicate its rules.
2. Look for concrete staleness signals:
   - Tests importing or targeting deleted files, symbols, routes, or removed feature flags.
   - Permanently skipped tests (`skip`, `xit`, `test.skip`, `pytest.mark.skip`, or language equivalents) with no active issue or tracker reference.
   - Orphaned snapshots, golden files, or test fixtures referenced by no test.
   - Redundant tests whose contract is already fully covered at a stronger boundary.
3. Require positive evidence before proposing removal. Prefer repairing a weak or drifted test over deleting needed coverage.

## 2. Obsolete skills, rules, commands, and subagents

1. Inspect only host-documented instruction and plugin surfaces actually present in the repository (for example `AGENTS.md`, `CLAUDE.md`, `.cursor/{rules,skills,commands,agents}`, `.agents/skills`, `.claude/`, `.opencode/`, `opencode.json`, `skills/`, `rules/`, `agents/`, `commands/`). Do not assume or invent files for hosts the repository does not configure.
2. Flag artifacts that target removed tools, deprecated workflows, superseded plugin layouts, or unreferenced orphan helper files and references.

## 3. Dead or broken references

1. Check relative Markdown links, file-path references, referenced scripts or commands (`package.json` scripts, `Makefile` targets, CLI subcommands), referenced skill, command, or subagent identifiers, and stale pinned version strings inside skills, rules, commands, and subagents.
2. Reuse the repository's existing link, manifest, or policy checker when available (for example `npm run check:links` or `npm run validate`) rather than re-implementing checks manually.

## 4. Cross-host instruction contradictions and drifted duplicates

1. Compare host instruction surfaces present in the repository across `AGENTS.md`, `.cursor/rules/*`, Claude copies (`CLAUDE.md`, `.claude/*`), and OpenCode copies or configuration (`.opencode/*`, `opencode.json` instruction paths; honor repository rules such as keeping `opencode.jsonc` untouched).
2. Flag two hygiene issues with exact file and line evidence:
   - **Factual contradictions:** conflicting test or build commands, conflicting branch, release, or approval rules, or contradictory file paths across host files.
   - **Drifted verbatim or mirror duplicates:** stale host copies that have fallen behind the canonical instruction file.
3. **Boundary routing:**
   - Wholly obsolete artifacts, dead mirrors, or broken paths → **Tier 3 cleanup PR finding**.
   - Active instructions that need restructuring, consolidation, pointer redesign, skill-description tuning, or context-budget reduction → **handoff finding to [context-optimization](../../context-optimization/SKILL.md)**.
   - Dead project RTK filters referencing a removed command → report the dead reference and hand off filter edits to [rtk-filter-design](../../rtk-filter-design/SKILL.md).
