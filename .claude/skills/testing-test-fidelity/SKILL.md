---
name: testing-test-fidelity
description: Use when creating, changing, moving, or reviewing tests.
paths:
  - "**/tests/**"
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/test_*.py"
  - "**/conftest.py"
---

# Test Fidelity

`testing.md` covers shape and balance. This rule covers a failure mode reviews
keep catching: tests that exist but no longer prove anything.

## Mocks Must Match Reality

- Mock URLs, paths, and payload shapes MUST match what the implementation
  actually calls (e.g. `/v1/` vs `/api/` prefix). A mismatched mock makes the
  test pass while exercising nothing
- When an endpoint or client changes, grep test mocks for the old shape in the
  same PR

## Refactors Preserve Coverage

- Moving or extracting logic MUST keep (or move) its dedicated unit tests —
  deleting the old test file without a successor silently drops coverage
- When an assertion becomes indirect (literal expectation → helper comparison),
  confirm something still verifies the concrete value independently

## No Duplicate Tests

- Two tests asserting the same behavior with the same inputs: keep one.
  Check especially after copy-paste test authoring

## New Logic Gets a Test Home

- A new module with branching logic (parsers, splitters, mappers) ships with
  its own test file — follow the nearest existing pattern
  (e.g. repository impl → repository test)
- New user-visible behavior (validation message, disabled state) gets a test
  at the layer where it is observable

## Anti-patterns

- Mock handler URLs that no code path requests
- Test names describing behavior the assertions don't check
- "Covered by the old test" claims after the old test was deleted
- Copy-pasted test pairs differing only in name
