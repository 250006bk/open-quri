---
name: review-as-user
description: Review a change from the standpoint of the person who uses it. Use from pr-review, or when asked whether a change does what was asked.
---

# Review as the user

Standpoint: the person who uses the feature. The question is whether the change does what was asked, correctly. Read the issue and its acceptance criteria, then the screens, API responses, and messages the user meets.

Reading the diff line by line finds bugs but not what is missing, so ask the questions below of the change as a whole. Raise a finding only where a question exposes a real problem; do not write one per question. Report findings in the format `pr-review` defines; this skill only says what to look for.


| Viewpoint | Question |
|-----------|----------|
| **Fit to the request** | Does the change really meet each acceptance criterion of the issue? Does it build something different from what was asked? |
| **Behavior the user sees** | What moves the sort order? What does the user see after surrounding data is updated or switched, and when a list is empty, a limit is hit, or a call fails? Does anything behave differently from what the user would naturally expect? |
| **Scope** | Does the change build more than the issue asks for? Would a simpler shape do? |
| **Verification** | If this broke, would a test fail or would someone notice? Judge by whether a break is caught, not by the number of tests. |

Ask when the change touches the area:

| Viewpoint | When | Question |
|-----------|------|----------|
| **Prior art** | New user-facing features | How do products the users already know name and split the same things? |

## Project rules to judge against

The questions above find where to look; the project's written rules say what is expected there. Cite the rule a finding rests on. Do not restate the rules here — read them at the source.

- **Scope** — the YAGNI section of the root `CLAUDE.md`: implement only what the current requirement needs, and prefer omission in public contracts.
- **Verification** — the TDD section of the root `CLAUDE.md` and the `testing-test-fidelity` skill.
- **Behavior the user sees** — `frontend-error-handling`, `frontend-i18n`, and `frontend-ux-writing` for UI changes.
