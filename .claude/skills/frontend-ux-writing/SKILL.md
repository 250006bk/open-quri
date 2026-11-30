---
name: frontend-ux-writing
description: Use when writing or reviewing Japanese user-facing UI text in learning-app, such as ja.json strings, button labels, and messages.
paths:
  - "apps/learning-app/src/i18n/locales/ja.json"
  - "apps/learning-app/**/*.tsx"
---

# Japanese UI Text

Keep on-screen Japanese short and natural. These rules cover text the user sees
(`ja.json` values and other rendered strings), not code comments or docs.

## Rules

- Do not put a half-width space between Latin letters, digits, or placeholders and Japanese. Write `HTML教材を開く` and `{time}の編集を読み込めませんでした。`, not `HTML の教材を開く` or `{time} の編集`.
- Drop a `の` that only joins two nouns when the compound reads naturally. Write `HTML教材`, not `HTMLの教材`.
- Keep a `の` when removing it changes the meaning or makes an unclear compound.

## Checklist

- [ ] Does any new `ja.json` value have a space between Latin/digits/placeholders and Japanese?
- [ ] Can a noun-joining `の` be removed without losing meaning?
- [ ] Were tests that assert the old text updated together?

## Anti-patterns

- Copying the spacing style of code comments or English into UI labels
- Long noun chains joined by `の` (`HTML の教材の欄`) where a compound would do
