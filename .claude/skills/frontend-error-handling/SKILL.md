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

Errors use dialogs (not toasts) to prevent users from missing them.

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
