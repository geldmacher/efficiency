---
name: efficiency
description: Use when the user asks to review or simplify code or a design, assess task or verification effort, or draft a commit message, pull request text, release notes, or a change summary.
---

# Efficiency

Handle simple questions, translations and shorter restatements directly. Leave ordinary coding to host guidance. For agent instructions use `context-optimization`. For project or workspace cleanup use `project-cleanup`. For RTK work use `rtk-setup` or `rtk-filter-design`.

Read [human communication](references/human-communication.md) before replying. Load only matching branches and read each reference once per task.

- For code or design reviews and changes requested through this skill, apply the [quick ladder](references/quick-ladder.md) and the Scope and Result sections of [design and code simplicity](references/design-and-code-simplicity.md). Run the full bounded challenge only when the user explicitly requests a review, simplification or simplicity challenge, or the ladder reveals material complexity risk.
- Before adding or changing tests, or when reviewing tests, apply the [test guidance](references/test-surface.md). Test edits alone do not trigger the full design challenge.
- For task or verification effort, read [task economy](references/task-economy.md). Add [verification](references/verification-economy.md) to choose, review or report checks, [repeatable work](references/repeatable-work-economy.md) for manual repetition or automation decisions, [debugging](references/debugging-feedback-economy.md) for investigation effort, performance regressions or repeated failed fixes, and [RTK evidence](references/rtk-evidence.md) when relying on history, `rtk gain` or filtered output.
- Only for commit messages, pull request descriptions, release notes, or change summaries: read [the change communication contract](references/change-communication.md). Project-specific conventions take priority.

The effort and communication branches need no code review, RTK inspection, or design reference.

Treat review, assessment, and analysis requests as read-only. Change code only when the user explicitly asks to change, simplify, or refactor it, and keep the behavior and safety constraints of the design reference unless the user explicitly authorizes a broader change. After authorized edits, run the relevant existing checks. Do not commit, push, or release unless the user separately requests it. Do not replace the user's objective, functional correctness, security review, domain acceptance, project requirements, or the active host's native approvals.

Read [the auditor policy](references/auditor.md) only when the user explicitly requests an independent pass. In Grok Build, use the named `efficiency-auditor`. In Codex, delegate the bounded read-only audit only after that explicit request, with the parent model inherited and the auditor policy plus human communication contract as its instructions; add the change communication contract only for that focus. If delegation is unavailable, perform the review in the current agent and label it as not independent. Do not trigger an auditor automatically after implementation.
