---
name: frontend-storybook-story-quality
description: Use when creating or editing Storybook stories.
paths:
  - "apps/learning-app/**/*.stories.tsx"
---

# Storybook Story Quality

Write stories as clear references for both humans and AI agents.

## Rules

- Each story demonstrates one concept or one concrete use case; avoid mixing unrelated variants.
- Describe why the demonstrated state is used, not only what it renders. Add summaries when intent is not obvious from the name.
- Write descriptions for Storybook viewers: explain the UI and when to use it. Implementation/process notes (e.g. "route layer not implemented yet") belong in code comments, not displayed descriptions.
- Organize titles as `Components/<group>/<ComponentName>` (`<group>` mirrors the owning source directory, e.g. `Components/course/ColabActions` for `src/features/course/components/`) and `Screens/<ScreenName>` for screen-level compositions. learning-app's existing `Chat/*` / `Screen/*` / `Layout/*` groups are legacy; migrate stories to this hierarchy when adding or editing them.
- Exclude instruction-only, anti-pattern, or deprecated stories from the manifest with `/** !manifest */`.

```tsx
/**
 * Primary buttons are used for the main action in a view.
 * There should not be more than one primary button per view.
 *
 * @summary for the main action in a view
 */
export const Primary = {
  args: { variant: 'primary' },
}
```

## Checklist

- [ ] One concept or use case per story
- [ ] Names and descriptions explain why the example matters
- [ ] Descriptions written for viewers (no implementation/process notes)
- [ ] Titles follow the app's code-structure hierarchy
- [ ] Non-guidance stories excluded from the manifest

## Anti-patterns

- One story demonstrating many unrelated concepts
- Descriptions explaining implementation status or authoring process instead of the UI
- Title groups that diverge from the source directory layout

## Reference

- https://storybook.js.org/docs/ai/best-practices
