---
name: frontend-component-structure
description: Use for component structure in learning-app and related React frontends.
paths:
  - "apps/learning-app/**/*.tsx"
---

# Component Structure

Keep components small enough that the next change is cheap. Reviews flag the
same growth pattern: one component accumulating fetch + display + edit + submit.

## Split Triggers

Treat any of these as a signal to extract before merging, not later:

- A component approaching ~300 lines or ~7 `useState` hooks
- One section owning an independent interaction cycle (popover + list + submit)
- A screen wrapper containing per-phase rendering (start / in-progress /
  result / error) — split into phase components instead of branching inline

## How to Split

- Extract by responsibility (candidate list UI + confirm action), not by JSX size
- Colocate extracted state with the extracted component; lift only what the
  parent truly shares
- Follow neighboring screens' structure so the codebase reads uniformly

## Anti-patterns

- Page components with 10+ `useState` and mixed data/UI concerns
- "It still works" as a reason to defer extraction while adding another feature
- Thin wrapper components that still own every phase branch
