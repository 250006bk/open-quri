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

Review from three standpoints. Each has its own skill with the questions to ask. They matter equally; low-risk bugs and cosmetic points come after all three.

| Standpoint | Skill | Asks |
|------------|-------|------|
| The person who uses it | `review-as-user` | Does it do what was asked, correctly? |
| The person who reads and changes it later | `review-as-developer` | Can it be understood and changed later? |
| The person who runs and protects it | `review-as-operator` | Does it keep running safely at a reasonable cost? |

Choose how to run them from the size and nature of the PR:

- **One agent** — a small PR, or one that touches a single concern. Load the three skills and review from each standpoint in turn.
- **One subagent per standpoint, in parallel** — a large PR, an ADR or design doc, a change to a public contract or DB schema, or a PR that spans several areas. Use your tool's subagent feature; if it has none, fall back to one agent.

Skip a standpoint only when it clearly does not apply (e.g. the operator standpoint for a typo fix in docs), and say which ones were skipped in the review body.

When using subagents:

- Give each one the PR number and exactly one standpoint skill. It reads the PR and surrounding code itself.
- It returns findings only: path, line, level, the evidence, and a suggestion. It must not create, edit, or submit a review, and must not post comments.
- Then consolidate. Check each finding against the code yourself, drop what the evidence does not support, merge findings that point at the same problem, and align the levels across standpoints. Write the single pending review in Phase 3.

| Level | Scope |
|-------|-------|
| **High** | Bugs with serious consequences, data integrity, security risks, significant performance or operating-cost problems, a design problem that becomes a breaking change if fixed after merge |
| **Medium** | Low-risk bugs, spec mismatch, test quality, other design problems |
| **Low** | Cosmetic, naming, formatting |
| **Info** | Non-blocking note or follow-up Issue link |

Explain **why** with evidence, in the form the Comment style section sets; acknowledge good parts; confirm with user before posting.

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

Japanese body, one `###` heading per finding. Reviews are read by everyone from senior engineers to student interns — keep it accessible.

```
### [High/Medium/Low/Info] <short phrase naming the problem>

<what happens>

<the condition it happens under, and why it should be fixed>

<what to change; parallel changes as a bullet list>

<priority, in one sentence>
```

### Body

- What happens, in terms of the result the user or the author sees
- What the author needs to fix it: the condition under which it happens and why it should be fixed now
- What you want changed
- Priority as the last sentence (「マージ前に直したいです」, 「後からでも大丈夫です」)

Info is a one-line note plus an Issue link for follow-ups. Consolidate Low findings into one comment; skip what a formatter or linter fixes automatically.

### Form

- One sentence per paragraph, one point per sentence.
- Explain the problem in at most two prose-only paragraphs; the request and the priority follow them.
- Use a bullet list only when there are two or more parallel changes or options, with no full stop (`。`) at the end of an item. Write the reasons as sentences; do not split them out into bullets.
- Write a single change as a sentence, not as a one-item list. Do not split one change into several items.
- Write each item as a noun phrase or a verb in its plain form (「`kind` を `stack` にする」). Use the request wording (「〜してほしいです」) once, in the sentence that introduces the list, not in the items.
- Use a table only when comparing several targets side by side shows the difference.
- State a clear finding as a request: 「〜にしてほしいです」. Ask a question only when you are unsure, and end it with 「？」.
- Evidence is one minimal reproducible example. Leave out commit hashes, browser names, and measurement steps.
- Ask for a test only when the test itself is the point.

### Wording

- Plain Japanese. No English design jargon (`load-bearing`, `smell`, `Hexagonal`, `transparent container`).
- Code identifiers, paths, and CLI commands stay in English.
- Name the concrete API/contract/code path instead of abstract critique.

### Example

```
### [Medium] 縦に積む図が用途と向きで限定されている

`layers` は箱を縦に積んで矢印でつなぐ汎用的な図ですが、名前と説明がモデルの層に寄っています。

向きも下から上に固定されていて、処理の流れを上から下へ描けません。

処理の流れや構成図も描けるよう、次のように変えてほしいです。

- `kind` を `stack` にする
- 説明文をモデルの層に限らない書き方にする
- 任意の `direction` で `up`（省略時）と `down` を選べるようにする

種類名は公開契約に入ると変えにくいので、マージ前に直したいです。
```
