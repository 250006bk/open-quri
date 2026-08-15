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
- Locale dictionaries must use the same key set unless the current story explicitly scopes otherwise.
- Static labels, including same-text labels like `PDF`, should still come from the dictionary when the surrounding UI is localized.
- Remove obsolete i18n tool references when replacing an i18n implementation.

## Checklist

- [ ] Does each key namespace match the caller or a shared concept?
- [ ] Do prefix tests reject unintended keys?
- [ ] Are comments and test names written for the current i18n implementation?

## Anti-patterns

- Reusing keys from another screen's namespace because the text happens to match
- Letting a bare parent prefix (e.g., `quiz_`) sneak past stricter sub-prefix tests
- Keeping comments about removed i18n libraries or generated message functions
