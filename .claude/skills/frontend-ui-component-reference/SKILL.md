---
name: frontend-ui-component-reference
description: Use before implementing or changing frontend UI, including the desktop app's screens and shared components.
paths:
  - "apps/learning-app/**/*.tsx"
  - "apps/desktop/src/renderer/**"
---

# UI Component Reference

For learning-app and desktop UI work, use Storybook MCP when available and check existing
Storybook-documented components and stories before implementing new UI.

## Session Setup

- Start Storybook with `pnpm storybook` in `apps/learning-app` before starting a
  Claude Code or Codex session that should use Storybook MCP.
- Storybook MCP tools are resolved at session initialization; if Storybook was launched after the session started, restart the session before relying on Storybook MCP.

## Rules

- Treat Storybook as the first reference for existing UI behavior and reusable components.
- Use Storybook MCP to inspect existing components and stories when the MCP tools are available in the current session.
- Before writing new UI, confirm whether an existing documented component or story already covers the need.
- Build every screen, including those in `apps/desktop`, from `@quri/ui` or learning-app's `components/ui`. Do not write raw `button`, `input`, `select`, `textarea`, or `dialog` elements or literal colors. CI rejects them on added lines; when no component fits, suppress the line with a reason as described in `packages/ast-grep-rules/README.md`.
- Do not restyle `Button`, `Badge`, `Input`, `Textarea`, or `SelectTrigger` through `className`. Pass only width, margin, and placement there; choose the look with `size` and `variant`, and add a variant to the component when a look recurs. CI rejects the rest on added lines.
- Prefer reusing or extending an existing component over creating a one-off implementation.
- Do not introduce a new visual variant unless existing documented states are insufficient.
- Add JSDoc summary or description for reusable components so Storybook manifests can explain when and why to use them.
- Add JSDoc descriptions for important props when the intended use is not obvious from the name alone.
- When changing props, states, or visual behavior, keep implementation and Storybook aligned.

```tsx
export interface ButtonProps {
  /** The icon to render before the button text */
  icon?: ReactNode;
}
```

## Checklist

- [ ] Used Storybook MCP when available, or otherwise checked Storybook artifacts directly
- [ ] Reused or extended an existing component when a suitable one exists
- [ ] Added or updated component and prop documentation when the UI contract changed
- [ ] Updated Storybook artifacts when implementation behavior changed

## Anti-patterns

- Implementing a new UI component without checking existing documented components first
- Ignoring available Storybook MCP tools and relying only on guesswork or ad hoc source inspection
- Changing a reusable component API without updating the documentation agents depend on
- Building one-off markup for a pattern already covered by an existing component
- Changing component behavior in code while leaving Storybook examples stale
