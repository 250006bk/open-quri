# open-quri shared agent instructions

This repository is the single source of truth for agent instructions and Skills
shared by open-quri and its private consumer repository. Keep private product,
infrastructure, and operational details in the private repository.

## Language

- Write README files, code comments, docstrings, test descriptions, PRs, and
  commits in Japanese.
- Write agent instructions, Skills, and code identifiers in English.

## TDD

Use the Red-Green-Refactor cycle: write one failing test for one behavior,
confirm that it fails for the intended reason, implement the minimum needed to
pass, and refactor only after Green. Do not skip tests for apparently simple
code or implement speculative behavior.

## YAGNI

Design with foresight but implement only what the current requirement needs.
Do not add fields, columns, methods, abstractions, or public API surface for a
hypothetical future use. Prefer omission in public contracts because adding a
field later is non-breaking while removing one is not.

## PR hygiene

Before submitting work:

- Remove passing `xfail` markers, stale import fallbacks, skips, commented-out
  tests, dead code, unused mocks, and avoidable lint/type suppressions.
- Make comments explain why or why-not and ensure they describe current
  behavior. Update stale names across code and documentation.
- Ensure test names match their assertions and documentation matches the
  implementation.
- Stage files explicitly and inspect the staged file list before committing.
- Keep build artifacts and unrelated files out of the change.

## Shared Skills

Shared Skills live in `.claude/skills/`. `.agents/skills/` exposes those same
directories to Codex through relative symlinks. Do not duplicate their content
in a consumer repository.
