# features

Feature-layer rules for `apps/learning-app/src/features`.

## Core rule

`src/features` is the primary unit of organization.

Each feature owns its domain-specific UI parts, hooks, stores, types, and reusable orchestration. Prefer adding code to an existing feature before creating new app-wide shared code.

## Public API

- External code must import from `@/features/<feature>`
- Do not import feature internals from outside the feature
- Treat files under `src/features/<feature>/...` as private unless re-exported from `index.ts`

The barrel is the contract.

## Typical structure

```text
src/features/<feature>/
  components/
  hooks/
  stores/
  types.ts
  index.ts
```

Add only what the current story requires.

- `components/`: feature-local UI
- `hooks/`: feature-owned orchestration and reusable logic
- `stores/`: feature-local client state
- `types.ts`: feature-local stable types
- `index.ts`: public API boundary

## Placement rules

- `src/features/<feature>/components`: feature-local UI
- `src/components`: app-wide shared presentational UI
- `src/components/screen`: route-level presentational screens

`screen` components may compose feature components.
Feature components must not depend on `src/components/screen`.

## State and orchestration

- Server state comes from TanStack Query
- Zustand is for client-only state
- Do not duplicate server data in stores

`src/pages` is the default place for container responsibility:
- read route params
- call top-level queries and stores
- map data to screen props
- wire navigation and route-scoped handlers

If orchestration is clearly feature-owned and reused across pages, move it into `src/features/<feature>/hooks` or another feature-local module.

Do not introduce shared container components under `src/components`.
