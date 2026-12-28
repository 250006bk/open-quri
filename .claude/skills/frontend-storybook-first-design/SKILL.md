---
name: frontend-storybook-first-design
description: Use when designing frontend UI or writing Storybook stories.
paths:
  - "apps/learning-app/**/*.stories.tsx"
---

# Storybook-First UI Design

Storybook is the source of truth for UI detail; story docs stay at user-value level.

## Rules

- Make every new UI viewable in Storybook, including screens outside learning-app such as the desktop app's settings (`Components/desktop-setup/Settings`). If something cannot be shown there, say why in the PR.
- Explore UI in the context where it will live: the story shows the whole screen or dialog (recreating existing chrome as a story-local mock is fine), not an isolated field or button.
- Do not extract a component during exploration unless it owns behavior (conditional display, state). Share pure utilities only; plan to inline simple markup at implementation time.
- UI detail specs — placement, menu folding, exact labels, variants — live in Storybook stories and descriptions. Do not restate them in feature README / ADR / story docs.
- Docs and ADRs record user value and durable decisions, and reference story titles for UI detail (e.g. "UI details: `Components/course/ColabActions`").
- When UI iterates, update the story; touch docs only if user value changed.

## Checklist

- [ ] Story shows the surrounding context, not a lone widget
- [ ] New component justified by behavior, not by "it needs a story"
- [ ] Docs free of placement/folding details; they reference story titles instead

## Anti-patterns

- A standalone story for a single form field that only makes sense inside a dialog
- Extracting a component solely to give it a story
- Rewriting ADR/story docs every time a button moves or folds into a menu
