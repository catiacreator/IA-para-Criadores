# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### IA para Criadores (`artifacts/ia-para-criadores`)
- **Preview path**: `/`
- **Type**: React + Vite (frontend-only, no backend)
- **Description**: Portuguese-language AI tools directory for content creators ("criadores")
- **Features**:
  - Sticky navigation with logo, links, and CTA
  - Hero section with search, eyebrow tag, headline, and stats
  - Horizontal category filter bar (tab pills)
  - Sidebar with category filters and pricing filters
  - Featured tool card (Estúdio Creator by Cátia) spanning full width
  - Tool cards grid (2 columns) with badges, ratings, tags
  - Mid-grid Estúdio Creator banner
  - Newsletter signup section
  - Footer
  - Live search filtering across all tools
  - Category and pricing filter interactivity
- **Font**: Montserrat
- **Color palette**: Dark theme (`#0d0d0f` bg), orange accent (`#ff6b35`), amber (`#ffb347`)
- **Data**: Static tool data in `src/data/tools.ts`; custom admin tools in `artifacts/api-server/data/custom-tools.json`
- **Pages**: `src/pages/Home.tsx`, `src/pages/Leaderboard.tsx`, `src/pages/Login.tsx`, `src/pages/Admin.tsx`, `src/pages/Profile.tsx`
- **i18n**: 5-language support (pt-PT 🇵🇹, pt-BR 🇧🇷, es 🇪🇸, en 🇬🇧, fr 🇫🇷) via `src/lib/i18n.tsx` (LangProvider + useLang hook). LangPicker dropdown in both navbars. Persisted in `localStorage("iapc_lang")`.
- **Auth**: Token `iapc_token`, session `iapc_session`. Admin: `catiacreator@gmail.com`. `useAuth` hook exposes `{ session, loading, refresh, logout }`.
- **Library access**: Gated by user registration + admin approval (status: pending/approved/rejected).
- **Admin**: CRUD tools at `/api/admin/tools`, user management at `/api/admin/users`, email broadcast at `/api/admin/broadcast`.
- **Navigation**: Sidebar-only category navigation. No horizontal pill bar (removed). "Ferramentas Cátia Creator" category at top (amber styling).
