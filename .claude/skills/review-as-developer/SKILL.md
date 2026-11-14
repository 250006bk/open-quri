---
name: review-as-developer
description: Review a change from the standpoint of the person who reads and changes it later. Use from pr-review, or when asked to review a design, an ADR, a contract, or a schema.
---

# Review as the developer who comes later

Standpoint: the person who reads this code or document later and has to change it. The question is whether it can be understood and changed. Read the model, the public contract, the schema, and any ADR or design doc.

Reading the diff line by line finds bugs but not what is missing, so ask the questions below of the change as a whole. Raise a finding only where a question exposes a real problem; do not write one per question. Report findings in the format `pr-review` defines; this skill only says what to look for.


| Viewpoint | Question |
|-----------|----------|
| **Model** | Which concepts appear? Are kinds and rules stated explicitly, or inferred from which optional fields are present? |
| **Language** | Do the UI, docs, code, and contract call the same thing by the same word? Look for two words for one thing and one word for two things. |
| **Irreversible decisions** | What becomes a breaking change once the contract or schema ships? What can never be backfilled for existing data if added later? Spend the review on what cannot be undone; a decision that is cheap to reverse needs less. |
| **Responsibility and boundaries** | Which layer or module should own this logic or data? Do dependencies point the right way? |
| **Duplicated knowledge** | Is the same rule written in two places that must change together? Conversely, is code that merely looks alike merged although it changes for different reasons? |

Ask when the change touches the area:

| Viewpoint | When | Question |
|-----------|------|----------|
| **Migration and compatibility** | Schema or contract changes | What happens to existing data and old clients? Can it be rolled back? |
| **Validation at the boundary** | Input from an API, an external service, or LLM output | Is outside input turned into a typed value once at the entry point, with the inside trusting it instead of re-checking? |
| **Rejected alternatives** | ADRs, design docs | Does the stated reason for rejection still hold against the alternative as one would actually design it? |

Keep a finding at the level of the decision under review: do not assume a particular DB schema when the PR decides concepts or a contract.

## Project rules to judge against

The questions above find where to look; the project's written rules say what is expected there. Cite the rule a finding rests on. Do not restate the rules here — read them at the source.

- **Model** — the "Make invalid states unrepresentable" section of the root `CLAUDE.md`.
- **Language** — the "Ubiquitous language" section of the root `CLAUDE.md`.
- **Irreversible decisions** — the YAGNI section of the root `CLAUDE.md`: adding a field to a public contract later is non-breaking, removing one is not.
- **Responsibility and boundaries** — the SOLID section of the root `CLAUDE.md`; check single responsibility on every change. Also the `CLAUDE.md` of each layer or package the change touches, `python-code-conventions`, and `frontend-component-structure`.
- **All viewpoints** — rules the repository keeps under `.claude/rules/`, when it has them, matched against the changed files.
