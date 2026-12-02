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

### Dependency direction (enforced by `eslint.config.js`)

The diagram and the table of cross-feature compositions live in `README.md` (コードの置き場所と依存の向き). Keep both in sync when the rules change.

`app` → `shells` / `pages` → `features` → `components` → `lib` / `stores` / `i18n`

- Only `app` imports `pages`, `shells`, `mocks` and `test`. A component that needs a page (like `AuthGuard` showing `LoginPage`) is composition and lives in `app`.
- `lib`, `stores` and `i18n` are the bottom layer: they import no feature and no component.
- Features do not import each other. Compose them in `pages` or `shells`, or pass what one needs in as props or slots.
- `components/ui` and `components/layout` know nothing about Quri's domain: they import no feature. `components/screen`, `components/material` and `components/schedule` may compose feature components.
- Stories and tests may combine layers to show or exercise a part in context.
- Write imports that leave a layer (or a feature or shell) with the `@/` alias. `quri/no-relative-cross-unit` enforces this so a relative path cannot slip past the layer rules.
- Do not create catch-all folders (`shared`, `common`, `misc`, `helpers`). Put code in the feature that owns it, or in `lib` when it depends on no feature. `quri/no-catch-all-folder` enforces this. Presentational parts used by several screens live in a folder named for their content (`components/material`, `components/schedule`), and story-only fixtures in `src/stories/fixtures`.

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
- Property tests (`fast-check`, `it` + `fc.assert(fc.property(...))`) suit pure functions at a trust boundary (parsing data from an iframe, a tool result, the server) or with a round trip or invariant to state ("never throws", "output stays within the caps", "parsing twice gives the same result"). Do not use them for component rendering. Name the file `*.properties.test.ts` next to the code, and keep the example tests for concrete cases. Before relying on a property, break the code it guards and confirm that fast-check reports a counterexample. A failing run prints the shrunk counterexample and `{ seed, path }`; pass them back as `fc.assert(property, { seed, path })` to replay it

## Commands

```bash
pnpm dev
pnpm test
pnpm test src/path/to/file.test.tsx
pnpm test -- --run
pnpm test:storybook   # first time: pnpm exec playwright install chromium
pnpm lint:fix && pnpm format
```
