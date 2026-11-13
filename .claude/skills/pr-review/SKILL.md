---
name: pr-review
description: Review a GitHub PR. Use when asked to review a pull request or given a PR URL.
---

# PR Review

Post pending review comments via GraphQL; user submits on GitHub. Input: PR number or URL.

## Phase 1: Gather context

- `gh pr view <number>` + `gh pr diff <number>`; read surrounding code
- Check `CLAUDE.md` and `.claude/skills/` for criteria

## Phase 2: Analyze

| Level | Scope |
|-------|-------|
| **High** | Bugs, data integrity, security |
| **Medium** | Spec mismatch, test quality, design |
| **Low** | Cosmetic, naming, formatting |
| **Info** | Non-blocking note or follow-up Issue link |

Explain **why** with evidence; acknowledge good parts; confirm with user before posting.

## Phase 3: Pending Review (GraphQL)

REST `event: "PENDING"` fails — use `gh api graphql`:

1. `gh pr view <number> --json id --jq '.id'` → `pullRequestId`
2. `addPullRequestReview(input: {pullRequestId})` → `review.id`
3. `addPullRequestReviewThread({pullRequestReviewId, body, path, line, side: RIGHT})`; `subjectType: FILE` (no `line`/`side`) for file-level
4. Edit via `updatePullRequestReviewComment`; delete only if needed

Every finding, Info included, goes in an inline thread (step 3). The pending review body is not shown in the GitHub UI until submit, so a finding written only there is invisible to the user who submits. Keep the body to a summary and verification results.

`line` = file line (not diff hunk). `side: LEFT` for deleted lines.

## Phase 4: Submit

User submits from **GitHub UI**, not CLI.

## Comment style

Japanese body, `###` heading per item, questions over assertions. Reviews are read by everyone from senior engineers to student interns — keep it accessible.

```
### [High/Medium/Low/Info] <topic>

<observation or concern — phrased as question>

<suggestion, if any>
```

- Plain Japanese. No English design jargon (`load-bearing`, `smell`, `Hexagonal`, `transparent container`).
- Code identifiers, paths, and CLI commands stay in English.
- Name the concrete API/contract/code path instead of abstract critique.
- Info: one-line note + Issue link for follow-ups.
- Consolidate Low; skip auto-fixable.
