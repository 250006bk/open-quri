# learning-app

Student-facing adaptive learning UI built with React, TanStack Query, and Zustand.

Directory-specific rules:
- `src/components/CLAUDE.md`
- `src/features/CLAUDE.md`

## Architecture

The app uses Bulletproof React as a base, but narrows shared UI more aggressively:

- `app/`: providers, routes, composition root
- `shells/`: window layout per platform (`shells/web`, `shells/desktop`). A shell only places things, such as where `<Sidebar />` from `features/navigation` goes and how it opens; shells compose pages and features, and features never import shells
- `pages/`: route-level containers
- `features/`: primary unit of domain ownership
- `components/`: app-wide presentational components only
- `lib/`: shared utilities and API setup
- `mocks/`: MSW handlers and mock data

`pages` may compose `@/components/screen/*`, `@/components/layout/*`, and feature barrels. Pages render content only; window chrome such as where the sidebar sits belongs to the shell, and the sidebar's content belongs to `features/navigation`.
Prefer route-level layout application; see `src/components/CLAUDE.md` for exceptions.

Do not import feature internals from outside a feature. Use `@/features/<feature>` as the public API.

## Data and state

- Server state: TanStack Query via `$api`
- Client state: Zustand only
- Do not use `useEffect` for data fetching
- Prefer `useSuspenseQuery` + `<Suspense>` for loading boundaries
- Do not duplicate server data in stores

`useApi()` belongs in pages and feature-owned logic, not shared presentational components.

API provider roles:
- `AuthApiProvider`: authenticated API client
- `MswApiProvider`: mock/dev API client
- `TestApiProvider`: test `ApiContext` wrapper

Current app-wide stores:
- `layoutStore`: sidebar UI state
- `themeStore`: theme state

Feature-local stores:
- `materialStore`
- `chatStore`
- `instructorQuestionCoachmarkStore`

## UI

- Component library: `@quri/ui` (shadcn/ui)
- Styling: Tailwind CSS
- Icons: `lucide-react`

## Testing

- Framework: Vitest + React Testing Library
- Mock API calls with MSW
- Use `TestApiProvider` for tests that need `ApiContext`
- When mocking a re-exported feature component, mock the underlying file path rather than the barrel
- Vitest has two projects: `unit` (jsdom, `src/**/*.test.tsx`) and `storybook` (story play functions in Chromium). `pnpm test` runs only `unit`; layout-dependent behavior (hover, truncation, focus, element positions) belongs in a story play function and runs via `pnpm test:storybook`, which CI also runs

## Commands

```bash
pnpm dev
pnpm test
pnpm test src/path/to/file.test.tsx
pnpm test -- --run
pnpm test:storybook   # first time: pnpm exec playwright install chromium
pnpm lint:fix && pnpm format
```
