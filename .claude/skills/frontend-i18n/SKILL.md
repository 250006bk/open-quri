---
name: frontend-i18n
description: Use for learning-app translation keys, namespaces, and locale dictionaries.
paths:
  - "apps/learning-app/**/*.ts"
  - "apps/learning-app/**/*.tsx"
  - "apps/learning-app/src/i18n/**/*.json"
---

# Frontend i18n Contracts

Keep translation keys predictable and aligned with the UI surface that owns them.

## Rules

- Use the namespace for the owning screen or shared concept (`course_`, `lecture_`, `material_`, `nav_`, `common_`).
- Shared wording used by multiple screens belongs in `common_`, not in one screen's namespace.
- Sub-prefix rules (e.g., `quiz_start_`, `quiz_result_`) must not be undermined by also allowing the bare parent prefix (`quiz_`).
- `ja.json` is the key base and `en.json` (the fallback) must have exactly the same key set. Other dictionaries may be partial; missing keys fall back to `en` per key.
- When adding a key, add it to both `ja.json` and `en.json`. Other dictionaries do not need to be updated in the same change.
- To add a UI language, add `src/i18n/locales/<code>.json` and set `has_ui_dictionary: true` for that code in `packages/contracts/locales/locales.json`. Do not hard-code language lists; `src/i18n/dictionaries.ts` registers dictionaries via `import.meta.glob`, and `dictionaries.test.ts` validates master parity, extra keys, and placeholder mismatches. Text direction comes from each master entry's `direction` field; RTL dictionaries are supported by the locale registry.
- Use the function returned by `useTranslation()` for translations during render. A component or custom hook that computes or returns translated render values must subscribe with `useTranslation()` itself; do not rely on callers or ancestors to subscribe. If module-level `t()` is needed during render, also call `useTranslation()` in that same component or hook so locale changes trigger a rerender.
- Static labels, including same-text labels like `PDF`, should still come from the dictionary when the surrounding UI is localized.
- Remove obsolete i18n tool references when replacing an i18n implementation.

## Checklist

- [ ] Does each key namespace match the caller or a shared concept?
- [ ] Does each component or custom hook that translates during render subscribe with `useTranslation()` itself?
- [ ] Do prefix tests reject unintended keys?
- [ ] Are comments and test names written for the current i18n implementation?

## Anti-patterns

- Reusing keys from another screen's namespace because the text happens to match
- Letting a bare parent prefix (e.g., `quiz_`) sneak past stricter sub-prefix tests
- Keeping comments about removed i18n libraries or generated message functions
