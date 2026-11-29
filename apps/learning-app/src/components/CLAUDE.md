# components

Shared component rules for `apps/learning-app/src/components`.

## Core rule

Anything newly added under `src/components` must be a **presentational component**.

- No TanStack Query
- No Zustand access
- No direct router usage
- No app-level orchestration or data fetching

Pass data and callbacks in via props. Container logic belongs in `src/pages`, `src/app`, or `src/features`.

Existing root-level files such as `AuthGuard` and `AuthApiProvider` are historical exceptions. Do not use them as precedent for adding more non-presentational components here.

## Directory roles

- `ui/`: Primitive reusable UI parts with minimal app-specific knowledge. Prefer `@quri/ui` / shadcn/ui wrappers and thin composition helpers here.
- `layout/`: Layouts shared by every shell, such as the immersive full-screen frame. The sidebar's content is a feature (`src/features/navigation`); where it sits is decided by each shell (`src/shells/*`).
- `screen/`: Screen-level presentational components. These define what one screen looks like, receive all state and callbacks via props, and are designed to be previewed in Storybook.

## Layout application

- Prefer applying shared layouts at the route level in `routes.tsx`
- Allow page-level wrapping only while a layout is used by one or two pages and the right abstraction is still unclear
- If usage spreads, promote it to route-level application

## Screen / page split

- `src/pages/`: Route-level container components. Read router params, call TanStack Query/hooks/stores, map API data to view models, and handle navigation.
- `src/components/screen/`: Presentational screens only. Render UI from props and emit events through callbacks.

This split exists so screens can be visually reviewed in Storybook and tested in isolation while pages stay focused on orchestration.

## Placement guide

Add a component to `src/components` only when it is app-wide and reusable across multiple features/routes, and it fits one of these:

- UI primitive or thin composition helper in `src/components/ui`
- Shared full-screen frame in `src/components/layout` (the sidebar's content belongs to `src/features/navigation`, its placement to each shell)
- Screen-level presentational component in `src/components/screen`

Otherwise, place it in the owning feature under `src/features/<feature>/components` or keep it in the route/page layer.
