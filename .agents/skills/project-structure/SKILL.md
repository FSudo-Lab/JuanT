---
name: project-structure
description: >-
  Enforces the JuanT feature-based src/ file and folder structure. Use whenever
  creating new routes, features, components, hooks, server actions, library
  modules, or documentation, or when refactoring or reviewing project layout.
---

# JuanT Project Structure

Follow this feature-based `src/` layout for all new code, refactors, and documentation in JuanT.

## Directory Map

```text
JuanT/
├── .agents/skills/                 # Workspace agent skills (committed to VCS)
├── docs/                           # Project documentation, scope, and ticket context
├── public/                         # Static assets (images, icons)
└── src/
    ├── app/                        # Next.js App Router: pages, layouts, route handlers, globals.css ONLY
    │   ├── _demo/                  # Parked demo routes (private folder, reserved for J-26)
    │   ├── account/                # Authenticated workspace & system-admin routes
    │   └── signin/                 # Authentication routes
    ├── components/                 # Truly shared UI (cross-feature)
    │   ├── dashboard/              # Shared dashboard shell, sidebar, frames, dialogs, primitives
    │   └── ui/                     # shadcn/ui primitives (configured via components.json)
    ├── features/                   # Domain-scoped feature modules
    │   ├── auth/                   # actions.ts, components/
    │   ├── employee/               # components/
    │   ├── hr/                     # components/ (includes team & manager rules)
    │   ├── marketing/              # components/ (landing page sections & nav)
    │   ├── system-admin/           # components/
    │   └── workspace/              # components/ (role-dashboard, workspace-section)
    ├── hooks/                      # Shared React hooks used across multiple features
    └── lib/                        # Shared infrastructure, configuration, and data
        ├── config/                 # App config & domain rules (access, navigation, roles, systems)
        ├── demo/                   # Prototype/mock datasets (kept isolated from live data)
        ├── supabase/               # Production Supabase client, server helpers, workspace queries
        └── utils.ts                # Generic utility helpers (e.g., cn)
```

## Placement Rules

| What you are adding | Where to put it |
| --- | --- |
| Route (`page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `route.ts`) | `src/app/<route>/` |
| Feature UI component | `src/features/<feature>/components/<kebab-case>.tsx` |
| Feature-only hook or helper | `src/features/<feature>/hooks/` or `src/features/<feature>/lib/` |
| Feature Server Actions (`'use server'`) | `src/features/<feature>/actions.ts` |
| Reusable UI primitive (shadcn/ui) | `src/components/ui/` |
| Shared dashboard chrome/layout component | `src/components/dashboard/` |
| Hook shared by 2+ features | `src/hooks/use-<name>.ts` |
| App-wide config (roles, nav, access, systems) | `src/lib/config/` |
| Production database/auth integration | `src/lib/supabase/` |
| Prototype/mock dataset | `src/lib/demo/` |
| Documentation, specs, ticket notes | `docs/` |

## Architectural Boundaries

1. **Keep `src/app/` routing-only**: Do not place feature components, hooks, or server actions inside `src/app/`. Route files (`page.tsx`, `layout.tsx`) should stay thin and import from `@/features/...`, `@/components/...`, and `@/lib/...`.
2. **No cross-route imports**: Never import from another route folder under `src/app/` (e.g., never `@/app/signin/actions`). Put shared actions in `src/features/<feature>/actions.ts`.
3. **Isolate demo code from production**:
   - Production Supabase code lives in `src/lib/supabase/`.
   - Mock/prototype data lives in `src/lib/demo/`.
   - Do not expose `src/app/_demo/` as a public route unless explicitly working on the System Admin demo entry point (J-26).
4. **Promote to shared only when shared**: Keep code inside `src/features/<feature>/` by default. Move a component to `src/components/` or a hook to `src/hooks/` only when two or more features depend on it.
5. **No loose docs in repo root**: Keep only standard root files (`README.md`, `AGENTS.md`, config files). Put all other specs, notes, and docs in `docs/`.
6. **Use `@/*` path aliases**: Prefer `@/` (mapped to `./src/*` in `tsconfig.json`) over deep relative paths (`../../`). Sibling imports (`./...`) within the same folder are fine.
7. **File naming**: Use `kebab-case.ts` / `kebab-case.tsx` for all files (except Next.js special route files). Prefix React hooks with `use-`.

## Adding a New Feature

When introducing a new domain (e.g., `payroll`, `leave`, `recruitment`):

1. Create `src/features/<feature>/` with only the subfolders it needs (`components/`, `hooks/`, `actions.ts`, `types.ts`, `queries.ts`).
2. Wire routes in `src/app/` to render components from `@/features/<feature>/components/...`.
3. Add any new shadcn/ui primitives via `components.json` (`src/components/ui/`).

## Verification Checklist

Before finishing a task that adds or moves files:

1. Confirm no feature components or `actions.ts` files were placed inside `src/app/`.
2. Confirm no loose documentation files were added to the repository root.
3. Run `pnpm exec tsc --noEmit` (or `pnpm build`) to confirm all `@/` and relative imports resolve cleanly.
