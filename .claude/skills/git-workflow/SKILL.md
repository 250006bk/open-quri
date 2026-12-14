---
name: git-workflow
description: Git workflow guidelines for commits, PRs, and branches. Use when committing, creating PRs, or reviewing git history.
---

# Git Workflow

## Commits

### Conventional Commits

```
<type>(<scope>): <description>

<body>

Co-Authored-By: Claude <model> <noreply@anthropic.com>
```

| Part | Content |
|------|---------|
| **type** | `feat`, `fix`, `refactor`, `test`, `docs`, `chore` |
| **scope** | Optional. Module or area affected |
| **description** | WHAT changed (imperative mood) |
| **body** | WHY it changed. Context, intent |

Don't describe HOW - the diff shows it.

### Commit Granularity

One commit = one intent. Review and clean before final submit:

```bash
git log --oneline main..HEAD  # Review history
git reset --soft main         # If cleanup needed
git add <files-for-intent>
git commit -m "<type>: <why>"
```

## Pull Requests

For a feature split into stacked PRs (draft to ready, review replies, keeping the stack in sync after a squash merge, several sessions), follow `stacked-pr-workflow`.

### Before Creating PR

```bash
git diff main...HEAD          # Full changes since branch
git log --oneline main..HEAD  # All commits
```

Analyze **all commits**, not just the latest.

### PR Description

Follow the repository's pull request template when one exists. Include:
- Summary of changes
- Implementation details
- Verification results

### Push

```bash
git push -u origin <branch>   # First push
git push origin <branch>      # Subsequent
```

## Checklist

- [ ] Each commit has one intent?
- [ ] Messages explain WHY, not just WHAT?
- [ ] No WIP/fixup commits in final PR?
- [ ] PR description covers all commits?
