# Evidence-Guided Design and Code Simplicity

Apply the [quick ladder](quick-ladder.md) once before using the relevant sections.

## Bounded challenge

Only for explicit reviews, simplifications or simplicity challenges, or material complexity risk found by the ladder, perform exactly one bounded simplicity challenge.

1. Name the root decision that creates most variants, branches, states, sources of truth, interface burden, or compatibility handling.
2. Check which complexity stays local and which callers and maintainers repeatedly face. Assess layers to trace and hidden or mutable state separately. Include everything a caller must know about signatures, ordering, invariants, errors, configuration and performance. Prefer project terms and utilities.
3. Require evidence of real variation or meaningful behavior for each abstraction. Would deleting it eliminate complexity or spread it to callers? A pass-through rarely helps.
4. Before adding layers or guards, check for dead paths, repeated decisions or validation, stubs and speculative safeguards. Remove only what in-scope evidence proves safe for behavior and every affected caller.

### Conflicting writes

When concurrent updates could lose data, distinguish compatibility with the old request format from preserving its overwrite behavior. Trace every writer, including old clients, retries and offline saves. Check both write orders, especially a legacy write after a newer versioned save. Identify which edits survive and how the user learns of a conflict.

Enforce the conflict decision atomically at the shared write boundary. A client flag, a version check only for upgraded writers or a documented overwrite risk cannot guarantee safety. For a stale version, keep the current value and let the caller retain and resolve its pending edit. For a write without a known base, preserve both edits and surface the conflict, or require a change to the write contract. A history that nobody is told to check still allows a silent overwrite.

If unchanged blind overwrites are mandatory, state that preventing silent loss is impossible under that constraint. Name the smallest change that would make the guarantee enforceable and any remaining client limitations. When asked for one check, choose the write order that would expose the unsafe fallback and specify the observable result.

### Generated-code smell signals

For explicit simplicity reviews or material complexity risk, scan for these signals in scope. Require a concrete location and safer alternative for each finding. Use no invented thresholds or specialized metric tools outside the project's own checks.

1. **Branching load:** nested conditionals, large switch/if cascades, or many early exits that force a reader to hold several paths at once. Prefer extracting the shared decision or collapsing dead branches over counting cyclomatic or cognitive complexity scores.
2. **File cohesion:** a file that mixes unrelated responsibilities or keeps growing around one hotspot. Prefer splitting by responsibility or moving helpers next to their callers. Do not treat a line-count ceiling as a simplicity target.
3. **Dead or redundant surface:** unused exports, empty stubs, copy-pasted blocks with renamed identifiers, pass-through wrappers that add no behavior. Remove only when every in-scope caller and required public surface stay safe.
4. **Type and error escape hatches:** new `any` / unbounded `unknown`, empty `catch`, or log-and-continue that hides failures. Prefer a precise type, a narrowed unknown, or an explicit error path at the trust boundary.
5. **Weak verification theater:** tests that mirror implementation structure, assert only mocks, or add coverage without a caller-visible contract. Prefer one check that would fail on a real defect over more lines of coverage. When tests are in scope, apply the test-surface cues. Do not recommend 100% coverage, mutation score zero, CRAP, or Halstead metrics unless the repository already uses those tools and the risk warrants them.

### Compare one alternative

Compare the current design with the smallest viable alternative. State the differences in observable behavior, risk, validation effort, locality, reader load and interface burden. Respect explicit output restrictions, including code-only replies.

Prefer the alternative only if it materially reduces independent concepts while preserving correctness, security, performance, lifecycle semantics, domain distinctions and project conventions. Otherwise explain why the current design suffices.

When state or testing makes a design difficult to follow, prefer the smallest practical state scope, returned results over hidden mutation, and controllable dependencies over construction inside the operation. Preserve justified caching, side effects, and lifecycle semantics. A useful boundary can earn its place by hiding meaningful complexity even with one implementation.

Test meaningful behavior through the interface used by callers; use internal test seams only when they isolate a real concern. Derive expectations from requirements, independent examples, or domain invariants, not from the implementation under test. Ask which concrete, relevant defect would make the test fail. Return values, side effects, errors, and justified absence are valid observations. Property tests, type checks, configuration contracts, and content contracts can protect meaningful requirements too. Improve a weak test to observe its intended contract; recommend removal only with evidence of redundancy or no contract value.

For a deliberately limited solution, explain its concrete operating limit and the observed condition that would justify changing it. Keep that rationale near the decision when it is needed for maintenance; do not add speculative upgrade infrastructure or a special comment marker.

For a comment asserting an invariant or constraint, consider a type, test, lint rule or boundary check. Recommend it only if simpler, more reliable, in scope and enforced at the relevant boundary. A possible check alone never justifies deleting a comment.

During authorized changes, remove only redundant comments directly. If a comment compensates for unclear code, propose or, when authorized, apply the smallest in-scope clarification. Keep rationale, external constraints and consequences that code cannot express.

Do not repeat the challenge recursively, enforce this vocabulary over the project's terms, equate fewer lines with better design, or manufacture a finding. Report a candidate rather than implementing it when behavior preservation is uncertain or the alternative expands the approved scope.

## Scope

For design simplicity, use the explicitly supplied design or proposal as the scope. For code simplicity, use an explicitly named scope first. Otherwise inspect the current Git change set: staged changes, unstaged changes, and untracked files reported by Git. If no changes exist or the project is not a Git repository, ask one focused question for the scope instead of expanding to the whole repository. Read nearby definitions, utilities, and conventions only when needed to assess the scoped code; keep findings and edits inside the approved scope.

Within that scope, check consistent names, cohesive concepts, reuse, derivable state, and redundant parameters. Comments should explain reasons or constraints that code cannot express; use the comment checks above to distinguish redundancy from unclear code. Keep code understandable without conversation history. Remove compatibility only when evidence shows that it was never shipped and every affected caller in scope is updated.

When the change exists only to stop an agent repeating a mistake, read [agent document design](../../context-optimization/references/agent-document-design.md) and apply its preference for that case.

## Result

For a design or code review, return a concise verdict, material findings with evidence, the root complexity decision when material, practical improvements, required validation, and evidence limitations.

### Test surface

When editing or reviewing tests, apply the [test guidance](test-surface.md) once per task.
