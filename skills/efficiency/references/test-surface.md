# Test surface

Apply these checks to authorized test edits and reviews of tests. This guidance does not authorize creating, running, or deleting tests outside the approved scope.

Before adding or changing a test, answer four questions. A missing answer means do not add that test yet:

1. What observable behavior, invariant, or independent contract does it protect?
2. What credible regression makes it fail?
3. Why does existing coverage not already catch that failure? Prefer one primary owner at the strongest boundary. Another layer needs its own distinct risk. Prefer extending a table-driven case or shared fixture over a near-duplicate.
4. Does it need a production seam (export, flag, wrapper, or injection hook) that no production caller needs? If it does, move the test to the real boundary instead.

Treat matches as clues. Report a concrete location and a safer in-scope alternative. A match alone does not justify removal.

- assertion-free coverage probes
- tests whose assertions still hold when the implementation under test returns nothing or an empty or default value
- self-comparisons and identity copies
- exact source, import, or string searches of the implementation
- private predicate or call-shape tests duplicated at a real boundary
- duplicate invocations of the same contract across layers without a distinct risk
- tests whose only purpose is preserving test-only exports, globals, or wrappers
- expected values produced by the helper or renderer under test
- mocks that implement the asserted behavior
- negative controls that pass for an unrelated reason

Optimize for confidence, not for how many tests are removed. A new test that must change under behavior-preserving refactoring is suspect; rewrite it at the owning boundary before adding it. An existing test with that shape is not automatically removable. Recommend removal only with evidence of redundancy or no contract value, and prefer improving a weak test so it observes the contract it was meant to protect.
