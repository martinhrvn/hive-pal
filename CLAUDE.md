# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Hive Pal is a full-stack beekeeping management application built as a monorepo using PNPM workspaces and Turbo.

## Essential Commands

### Development
```bash
# Start all services (frontend, backend, database)
pnpm dev

# Start individual services
cd apps/frontend && pnpm dev  # Frontend on http://localhost:5173
cd apps/backend && pnpm dev    # Backend on http://localhost:3000/api

# Database operations (from apps/backend)
pnpm db:up                     # Start PostgreSQL (port 6543) and MinIO in Docker
pnpm prisma:generate          # Generate Prisma client
pnpm prisma migrate dev       # Run migrations
pnpm seed                     # Seed database with test data
```

### Building & Testing
```bash
# Build all packages
turbo build

# Linting and formatting
turbo lint                     # Lint all packages
turbo format                   # Format all code
turbo format:check            # Check formatting

# Testing (from apps/backend)
pnpm test:unit               # Run backend unit tests (Vitest)
pnpm db:up:test              # Start the test database, needed by test:e2e
pnpm test:e2e                # Run backend E2E tests
pnpm test:watch              # Watch mode for unit tests

# Frontend testing (from apps/frontend)
pnpm typecheck               # Type checking
pnpm test:unit               # Unit tests (Vitest)
pnpm test:ct                 # Component tests with Playwright
```

Playwright browsers are provided by `devenv` (`devenv.nix`), not the host. Run
browser-based commands (component tests, e2e, screenshots) through it and drop
the host library path, otherwise Chromium fails with missing shared libraries:

```bash
devenv shell -- bash -c 'unset LD_LIBRARY_PATH; cd apps/frontend && pnpm test:ct'
```

## Architecture

### Tech Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, shadcn/ui components, React Query, React Router, Zustand
- **Backend**: NestJS, Prisma ORM, PostgreSQL, Better Auth, Winston logging
- **Shared**: Zod schemas for validation across frontend/backend
- **Infrastructure**: Docker, Prometheus, Grafana, Loki for monitoring

### Project Structure
```
apps/
  frontend/          # React application
  backend/           # NestJS API
  e2e/              # Playwright E2E tests and living guides
  ai-app/           # AI service (Python): transcription and analysis
  hivescale/        # HiveHub integration notes and compose overlay
packages/
  shared-schemas/    # Zod schemas shared between frontend/backend
  page-objects/      # Page objects for E2E testing
docs/                # Docusaurus site published to docs.hivepal.app
```

### Key Architectural Patterns

**Authentication & Authorization**
- Better Auth with session cookies (password, magic link, passkeys, OIDC, Google/Facebook), configured in `apps/backend/src/auth/better-auth.ts`
- `JWT_SECRET` is not used for sign-in; it signs calendar feeds, HiveHub requests and file links
- Apiary-level data isolation - users can only access their own apiaries' data
- Auth guards in backend: `@UseGuards(JwtAuthGuard)` (the name is historical, it checks the Better Auth session). Add `ApiaryContextGuard, ApiaryPermissionGuard` on apiary-scoped controllers, `RolesGuard` for admin routes
- Frontend auth state managed in `apps/frontend/src/context/auth-context/`, client in `apps/frontend/src/lib/auth-client.ts`

**Data Flow**
1. Frontend makes API calls using Axios with interceptors (`apps/frontend/src/api/client.ts`), which send the selected apiary as `x-apiary-id`
2. React Query manages server state and caching
3. Backend validates requests using Zod schemas
4. Prisma handles database operations with type safety
5. Response types come from the shared schemas

**Database Schema Key Relationships**
- Users → Apiaries (one-to-many)
- Apiaries → Hives (one-to-many)
- Hives → Inspections, Queens, Equipment (one-to-many)
- Complex domain model for beekeeping management

**Backend Module Structure**
Each feature module in `apps/backend/src/` follows this pattern:
- `*.module.ts` - Module definition
- `*.controller.ts` - HTTP endpoints
- `*.service.ts` - Business logic and database access through `PrismaService`

Request and response types are Zod schemas in `packages/shared-schemas`, not per-module DTO classes.

**Frontend Component Structure**
- Components use shadcn/ui primitives from `apps/frontend/src/components/ui/`
- Routes are declared in `apps/frontend/src/routes.ts`; each points to a thin module in `src/route-modules/` that re-exports a page from `src/pages/`
- Forms use React Hook Form with Zod validation
- API integration through React Query hooks in `apps/frontend/src/api/hooks/`

### Environment Configuration

**Frontend** (`apps/frontend/.env`):
```
VITE_API_URL=http://localhost:3000
VITE_SENTRY_DSN=           # Optional error tracking
```

**Backend** (`apps/backend/.env`):
```
DATABASE_URL="postgresql://postgres:postgres@localhost:6543/beekeeper?schema=public"
BETTER_AUTH_SECRET=your_random_secret
BETTER_AUTH_URL=http://localhost:3000
FRONTEND_URL=http://localhost:5173
JWT_SECRET=your_jwt_secret
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=changeme-in-production
SENTRY_DSN=                # Optional error tracking
```

Start from the `.env.example` next to each file. The root `.env.example` is for the Docker Compose files, not for development. All variables are documented in `docs/docs/self-hosting/configuration.md`.

### API Documentation
- Swagger UI available at `http://localhost:3000/api` when backend is running
- API uses RESTful conventions with `/api` prefix
- Endpoints require a session unless they are deliberately public, such as `/api/auth/*`, `/api/health` and `/api/version`

### Testing Strategy
- **Unit Tests**: Vitest in the backend (`src/**/*.spec.ts`) and frontend
- **Backend E2E Tests**: Vitest (`apps/backend/test/*.e2e-spec.ts`) against the PostgreSQL from `docker-compose-testdb.yml`
- **E2E Tests**: Playwright for full user workflows. The smoke suite runs in CI against each PR's preview
- **Component Tests**: Playwright stories model (`@playwright/test`). Scenarios are named exports in `*.story.tsx` next to the component; specs call `mount(path/under/src/ExportName, props)` with no JSX. `pnpm test:ct` starts the story gallery (`playwright/gallery/`) on its own Vite server (`vite.gallery.config.ts`, port 3100), separate from the React Router dev server. `pnpm gallery` opens the same gallery for browsing stories by hand (`?story=<id>&props=<json>`).

### Error Handling
- Global exception filter in backend (`apps/backend/src/global-exception.filter.ts`)
- React error boundaries for frontend in `apps/frontend/src/root.tsx`
- Sentry integration for production error tracking (when configured)

### Monitoring & Logging
- Winston logger with Loki integration for centralized logging
- Prometheus metrics exposed at `/metrics` on a dedicated internal port (`METRICS_PORT`, default 9100) via a standalone HTTP server — intentionally not on the public `/api` surface (see `apps/backend/src/health/prometheus/metrics-server.ts`)
- Health checks at `/api/health`, deployed commit at `/api/version`
- Custom logging interceptor tracks all API requests

### Important Conventions
- All database queries must respect apiary ownership (check `apiaryId` in queries)
- Use Zod schemas from `shared-schemas` for validation
- Follow NestJS dependency injection patterns
- Use React Query for all server state management
- Import API hooks from their own file (`@/api/hooks/useHives`), not from the `@/api/hooks` barrel. ESLint rejects new barrel imports; when you touch a file that still has one, fix it and run `pnpm lint:prune` in `apps/frontend`
- Components should use Tailwind CSS classes, avoid inline styles
- API responses follow consistent structure with proper HTTP status codes

### Docker and self-hosting docs
The published image is one container serving the API and the web app. When you add, rename or remove an environment variable, or change how the container starts, update in the same PR:
- `docs/docs/self-hosting/configuration.md` (the full reference)
- `.env.example` and the root `docker-compose*.yaml` files if self-hosters need it; those files pass on only the variables they list
- `docs/docs/_docker-compose.mdx` **and** the copy in `README.md` if the app can't run without it. Keep the two identical

Check docs changes with `pnpm --filter docs build`, which fails on broken links.

### Touching a frontend component
When a focused change (a bug fix or feature in a few components) modifies a frontend component, also do this pass on the files you touched (not the whole tree) before finishing. Skip it for broad or mechanical changes that touch many files, such as renames, moves, codemods or dependency bumps; mixing a clean-up pass into those makes them hard to review.
- **i18n**: every user-visible string (labels, buttons, placeholders, toasts, warnings) goes through `t()`. Add keys to the `en` and `sk` locales only; other locales are filled in through Weblate. Reuse existing `common:` keys (e.g. `common:actions.cancel`) where they fit.
- **Locale formatting**: locale JSON is Prettier-formatted too. The `printWidth: 0` override in `.prettierrc` expands arrays the same way Weblate's serializer does; the Weblate components must keep `json_indent = 2` and key sorting off (`pnpm weblate:format:check`). Run `pnpm format` after editing `en` or `sk` so Weblate pushes don't conflict.
- **React review**: apply the `composition-patterns` and `react-best-practices` skills (vendored in `.claude/skills/`) to the touched code and fix what they flag.
- **Sonar**: check the touched files for open MAJOR or higher issues and fix them. The API is public:
  `curl -s "https://sonarcloud.io/api/issues/search?componentKeys=martinhrvn_hive-pal:<path/from/repo/root>&resolved=false&severities=MAJOR,CRITICAL,BLOCKER"`.
  Ignore duplication findings.
- **Dates**: display dates with `useDateFormat()` (`apps/frontend/src/hooks/use-date-format.ts`), which respects the user's date format and week start, not raw date-fns `format`.

### Handling modifications / push
 - never push straight to `main`; pushing feature-branch work to its feature branch (e.g. `feat/seasons`) is fine
 - when the user explicitly asks for a handoff (e.g. "package these changes", "give me a zip"), put modified files in a .zip archive with the relevant repository structure. Do not do this for normal edits.