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

Two things matter most, and equally: the design is sound, and there is no bug with serious consequences. Spend the review on these two; low-risk bugs and cosmetic points come after.

Reading the diff line by line finds bugs but not design problems, because a diff shows what was written, not what is missing. So also ask these questions of the change as a whole. All of them apply to an ADR or a change to a public contract or DB schema; for a small fix, ask only the ones that apply.

1. **Model** — Which concepts appear? Are kinds and rules stated explicitly, or does the reader have to infer them from which optional fields are present?
2. **Language** — Do the UI, docs, code, and contract call the same thing by the same word? Look for two words for one thing and one word for two things.
3. **Irreversible decisions** — What becomes a breaking change once the contract or schema ships? What can never be backfilled for existing data if it is added later?
4. **Behavior the user sees** — What moves the sort order? What does the user see after the surrounding data is updated, replaced, or switched?
5. **Rejected alternatives** — Does the stated reason for rejection still hold against the alternative as one would actually design it?
6. **Prior art** — How do products the users already know name and split the same things?

Keep a finding at the level of the decision under review: do not assume a particular DB schema when the PR decides concepts or a contract.

| Level | Scope |
|-------|-------|
| **High** | Bugs with serious consequences, data integrity, security, a design problem that becomes a breaking change if fixed after merge |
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
