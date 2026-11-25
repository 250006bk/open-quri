---
name: changelog
description: Use when adding or editing Quri roadmap/changelog content, release notes, or changelog navigation in learning-app.
paths:
  - "apps/learning-app/src/features/changelog/content.ts"
  - "apps/learning-app/src/features/changelog/constants.ts"
  - "apps/learning-app/src/pages/ChangelogPage*.tsx"
---

# Changelog

Keep the public changelog learner-facing and traceable.

To also announce a release in-app with the update banner and showcase dialog, see the
`update-showcase` skill.

## Scope

- Changelog entries are for learning-app learners only.
- Include only learner-facing changes.
- Roadmap items should stay keyword-focused; mark only in-progress items explicitly.

## Writing

- Write release notes for end users, not implementation notes.
- Avoid internal component names, code terms, and PR numbers in the visible changelog.
- Describe what changed for learners and why it matters.

## Files to Edit

The paths below are relative to the open-quri repository root. When invoked from
the private consumer, make the change in a separate open-quri checkout and then
bump `vendor/open-quri`; do not edit the pinned submodule in place.

- Update roadmap and changelog content in `apps/learning-app/src/features/changelog/content.ts`. `ChangelogPage.tsx` only renders it.
- Keep `content.ts` data only. `.sonarcloud.properties` excludes it from SonarCloud duplication detection, so put types in `types.ts` and logic in another module such as `locale.ts`.
- Keep unread-notification versioning in sync with the latest visible changelog entry. Prefer deriving it from changelog data; if it is manually managed, update `CHANGELOG_VERSION` in `apps/learning-app/src/features/changelog/constants.ts`.
- Update `apps/learning-app/src/pages/ChangelogPage.test.tsx` when the visible entries, labels, or navigation behavior change.
- Do not update locale JSON files for changelog entries unless the changelog content has been moved into i18n resources.

## Traceability

- Base changelog updates on real PRs, issues, or commits.
- When committing a changelog update, include the referenced PRs/issues/commits in the commit message body so the public page stays clean while the source trail remains discoverable.
