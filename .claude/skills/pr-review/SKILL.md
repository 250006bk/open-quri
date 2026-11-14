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

These matter most, and equally. Spend the review on them; low-risk bugs and cosmetic points come after.

- The design is sound.
- No bug with serious consequences.
- No security risk.
- No performance concern.
- No marked change in operating cost.

Reading the diff line by line finds bugs but not the rest, because a diff shows what was written, not what is missing. So also ask the questions below of the change as a whole. Raise a finding only where a question exposes a real problem; do not write one per question.

Always ask:

| Viewpoint | Question |
|-----------|----------|
| **Model** | Which concepts appear? Are kinds and rules stated explicitly, or inferred from which optional fields are present? |
| **Language** | Do the UI, docs, code, and contract call the same thing by the same word? Look for two words for one thing and one word for two things. |
| **Irreversible decisions** | What becomes a breaking change once the contract or schema ships? What can never be backfilled for existing data if added later? |
| **Behavior the user sees** | What moves the sort order? What does the user see after surrounding data is updated or switched, and when a list is empty, a limit is hit, or a call fails? |
| **Responsibility and boundaries** | Which layer or module should own this logic or data? Do dependencies point the right way? |
| **Scope** | Does the change build more than the issue asks for? Would a simpler shape do? |
| **Security** | Who can read and who can change this? Can a request reach another user's data? Does untrusted input reach a query, a prompt, a shell, or a log? |
| **Performance** | What happens as rows, users, or payload size grow? Check query count, indexes, limits, and work done per request. |
| **Operating cost** | Does this change what people must do to run it, or what it costs: new infrastructure, external API usage, manual steps, alerts nobody will notice? |

Ask when the change touches the area:

| Viewpoint | When | Question |
|-----------|------|----------|
| **Failure and concurrency** | Writes, external calls | What is left behind if it fails halfway? What if two requests act at once? |
| **Migration and compatibility** | Schema or contract changes | What happens to existing data and old clients? Can it be rolled back? |
| **Rejected alternatives** | ADRs, design docs | Does the stated reason for rejection still hold against the alternative as one would actually design it? |
| **Prior art** | New user-facing features | How do products the users already know name and split the same things? |

Keep a finding at the level of the decision under review: do not assume a particular DB schema when the PR decides concepts or a contract.

| Level | Scope |
|-------|-------|
| **High** | Bugs with serious consequences, data integrity, security risks, significant performance or operating-cost problems, a design problem that becomes a breaking change if fixed after merge |
| **Medium** | Low-risk bugs, spec mismatch, test quality, other design problems |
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
