# Quick ladder

First establish the required behavior, fixed constraints, and available repository evidence. For a self-contained request, work from the supplied example or design. For a bug-related simplification, trace the affected flow and callers to distinguish a shared cause from a symptom at one call site. Prefer correcting the shared cause within the approved scope; report affected callers outside that scope rather than silently expanding the change.

Treat competing writes to shared state as material complexity risk before accepting any option. Check whether a caller outside the proposed change can still break the required guarantee.

Only for an explicit review, simplification or simplicity challenge, or when you find material complexity risk (such as conflicting sources of truth for saved state), read and run the [bounded challenge](design-and-code-simplicity.md) once. Otherwise skip it. Resolve the link beside this file in the same plugin package. Reuse loaded guidance. Stay in scope.

Then stop at the first evidence-supported sufficient option:

1. Omit or delete work that current requirements do not need.
2. Reuse a capability already present in the project.
3. Use the standard library or a native platform capability.
4. Use an already installed dependency only when it lowers total reader, maintenance, and validation burden.
5. Add the smallest local implementation that satisfies the requirement and its necessary quality boundaries.

Apply these principles.

- **YAGNI:** remove speculative requirements, unproved flexibility, and protection for cases the current scope does not require. Missing usage evidence alone does not prove existing behavior is unnecessary; require evidence that removal is safe, including for rarely used error handling and compatibility paths. Before adding complexity for a speculative or vanishingly unlikely race, concurrency, or security edge case, explain the concrete failure mode, its likelihood, and the complexity cost to the user and get their buy-in. Evidence-backed security, correctness, or data-loss risks, requirements the user stated, and existing protections need no extra buy-in.
- **KISS:** minimize independent concepts, trace depth, hidden or mutable state, and interface burden. Assess the whole affected call chain: shortening one function does not simplify the design if it shifts complexity into callers. Do not use line or file count as a proxy for simplicity.
- **DRY:** keep each piece of knowledge, rule, decision, and validation in one authoritative place. Consolidate when the same domain rule must change together for the same reason; keep rules separate when they can evolve independently. Similar syntax alone does not justify an abstraction when the underlying behavior or lifecycle differs. Distinguish a rule's authoritative definition from its enforcement: preserve necessary checks at each trust boundary even when their logic is similar.

Use the ladder silently unless it changes the selected solution, scope, or material risk, or the user asks for the reasoning. Do not optimize for one-liners, line-count or file-count targets, named intensity modes, or a fixed one-test rule. Preserve user requirements, public interfaces, persisted formats, correctness, security, accessibility, data-loss protection, performance, lifecycle semantics, domain distinctions, project conventions, and proportionate verification.
