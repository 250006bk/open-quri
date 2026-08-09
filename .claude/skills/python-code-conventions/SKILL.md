---
name: python-code-conventions
description: Use when creating or changing Python code.
paths:
  - "**/*.py"
---

# Python Code Conventions

Domain Modeling Made Functional + Robust Python.

## Core Principles

1. **Immutability** - `@dataclass(frozen=True)`, state transitions return new instances
2. **Type Safety** - `X | None` over `Optional[X]`, wrapper types for IDs
3. **Illegal States Unrepresentable** - Separate types for different states
4. **Variant Design** - ABC inheritance for sum types

## Example

```python
@dataclass(frozen=True)
class Job:
    status: JobStatus

    def start(self) -> "Job":
        return dataclasses.replace(self, status=JobStatus.RUNNING)
```

## Naming

| Type | Pattern | Example |
|------|---------|---------|
| Value Object | `PascalCase` | `UserId` |
| Factory | `create`, `from_*` | `Job.create()` |
| State transition | Verb | `job.start()` |
| Query | `get_*`, `is_*` | `is_completed()` |

## Anti-patterns

- Mutable state transitions
- Non-frozen dataclasses in domain
- Raw primitives for IDs
- Business logic in infra layer
