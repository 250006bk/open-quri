---
name: frontend-error-handling
description: Use for user-visible frontend error handling and related acceptance criteria.
paths:
  - "apps/learning-app/**/*.tsx"
---

# Error Handling Policy

Guidelines for error handling in story acceptance criteria and technical notes.

## Feedback Display

- Success: Toast (auto-dismiss)
- Validation error (422): Inline in form (near the input field)
- Business error (409, 404): Dialog (user must dismiss)
- Server error (500) / Network error: Dialog (user must dismiss)

Error dialogs stay visible until the user dismisses them.

### Material note autosave

Show failures beside the affected editor for the material note autosave
pipeline. This covers background saves (POST/PATCH) and deletes (DELETE) queued
when a cleared note field loses focus or the user confirms deletion. Show an
inline status for business errors such as a deleted note (404) or reaching the
note limit (409), server errors, and connectivity failures. Keep the status
visible while it needs attention, and keep any unsaved text available to select
and copy.

Keep the confirmation dialog for explicit note deletion and for leaving the
viewer when unsaved content would be lost. Apply the default feedback rules to
mutations outside this editor's autosave pipeline.

## Multi-step API Calls

When a sequential flow (e.g., create → attach) fails midway:

- No rollback or retry
- Show dialog explaining what succeeded and what failed
- Provide a path for manual recovery

Rationale: Avoid cascading failures from rollback attempts. Already-created data is not invalid.

## Story Criteria Guidelines

- User-reproducible errors (validation, duplicates): Include in acceptance criteria
- Multi-step partial failures: Include in acceptance criteria (users encounter these)
- Network/500 errors: Do NOT include in acceptance criteria (handled by common implementation)
