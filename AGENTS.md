# AGENTS.md

Guidance for AI coding agents working in `acme`, the template monorepo and source of truth for all `saas`-profile sibling projects.

Project conventions and defaults live in [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md).

## Friction Log

- Log papercuts and friction (tooling, docs, APIs, tests, conventions) as you hit them with `npx frog log`.
- Do not add global, system, or internal friction.
- Run `npx frog list` first to see what is already known.

Entries live in `.agents/friction-log/`, one directory each. A GitHub Action reports them as issues and deletes the entry once the issue closes, so anything still in that directory is still outstanding.

## Standards

This repo follows the fleet's shared standards, checked by `standy` (`~/dev/standy`).

- Before editing, run `standy standards --for <paths>` for the rules that apply to the files you will touch.
- Before finishing, run `standy check --changed --fix-hints` and fix what fails. It only sees tracked files, so run `git add -N` on new files first.
- When a failure is unclear, `standy explain <rule>` prints what the rule asserts, why, and how to fix it.

## Stack

- **Framework:** Next.js 16 (App Router, Turbopack dev), Hono on Node 24
- **Language:** TypeScript (strict)
- **Styling:** Tailwind CSS v4, base-ui primitives, shadcn-style composition
- **Database:** Prisma 7, PostgreSQL 18
- **Auth:** Better Auth (email + password, secure cookies)
- **Email:** Resend via `@repo/transactional` (React Email templates)
- **Monorepo:** Turborepo + pnpm 11 workspaces (`apps/*`, `packages/*`)
- **Lint / format:** oxlint + oxfmt (NOT ESLint / Prettier)
- **Testing:** Vitest (unit), Playwright (e2e, chromium/firefox/webkit)

## Layout

```
apps/
  web/        Next.js (main app)             https://acme.web.localhost
  landing/    Next.js (marketing site)       https://acme.landing.localhost
  api/        Hono + tsdown (REST API)       https://acme.api.localhost
packages/
  ui/                  Shared React components, TanStack Form fields, base styles
  auth/                Better Auth config; exports ./server (api) and ./client (web/landing)
  db/                  Prisma client singleton + schema (User, Session, Account, Verification)
  transactional/       React Email templates + Resend sender
  config-typescript/   Shared tsconfig bases (nextjs / server / react-library / vite)
  config-next/         The base both Next configs spread (flags, security headers, dev origins)
  config-vitest/       Shared Vitest configs (react.ts, node.ts)
  portless-env/        App registry (./apps: names, loopback ports, URL defaults) + `portless get` lookup (applyPortlessUrls)
docs/                  CONVENTIONS.md + superpowers specs
agents/counselors/     Agent role definitions
tests/                 Root Playwright e2e specs
docker-compose.yml     Local Postgres 18 on :5432
```

## Dev workflow

Real scripts from root `package.json`:

```bash
pnpm dev                 # turbo dev; runs all apps behind portless concurrently
pnpm build               # turbo run build (db:generate runs first via dependsOn)
pnpm start               # turbo run start
pnpm typecheck           # turbo run typecheck (tsc --noEmit per workspace)
pnpm lint                # oxlint . at the root
pnpm format              # oxfmt (write)
pnpm format:check        # oxfmt --check (used in CI)

pnpm test                # turbo run test; Vitest in every workspace
pnpm test:e2e            # builds the apps, then playwright test starts them on loopback ports
pnpm test:e2e:ui         # playwright with interactive UI

pnpm db:generate         # prisma generate
pnpm db:push             # prisma db push
pnpm db:seed             # seed sample data

pnpm fallow:dead         # cross-file dead code / unused exports / cycles
pnpm fallow:dupes        # duplicate-code detection
pnpm fallow:health       # repo health score
pnpm fallow:audit        # base=main audit
pnpm clean               # turbo run clean && rm -rf node_modules
```

Per-app dev: `pnpm dev --filter=web` (or `api` / `landing`).

## Portless (dev URLs)

Every app's `dev` script wraps the framework in `portless run --name <subdomain> …`, giving each one a stable HTTPS URL on `:443` instead of guessing port numbers. Cookies, OAuth redirects, and CORS allowlists stay valid across worktree switches.

One-time per machine:

```bash
npm install -g portless
sudo portless proxy start --https     # binds :443, trusts the local cert
```

Worktrees auto-prefix the subdomain: `main` → `https://acme.web.localhost`, branch `fix-styles` → `https://fix-styles.acme.web.localhost`. Each gets an auto-assigned backing port; no collisions.

The api exposes `/openapi.json`, the Scalar UI at `/docs`, and a markdown export at `/llms.txt`; see `apps/api/src/app.ts`.

`packages/portless-env/src/apps.ts` is the app registry: each app's Portless name and loopback port, the URL env vars each app fills, and the canonical `https://<name>.localhost` defaults derived from the names. Add or rename an app there. Application code reads defaults from the browser-safe `@repo/portless-env/apps` (auth host patterns and trusted origins, landing's `webAppUrl()`, the web `metadataBase`, the OpenAPI server, Playwright's loopback URLs); it has no `node:` imports.

App configs call `applyPortlessUrls(["WEB_APP_URL", …])` from `@repo/portless-env` at the top of each `next.config.ts` / `tsdown.config.ts`. It runs `portless get` once per app and fills each env var only when it is unset or still holds its canonical default; a failed lookup throws. It is a no-op unless `PORTLESS_URL` is set, so CI and production keep their real values. Tests in `tests/e2e` import URLs from `tests/e2e/urls.ts`, which are the registry's loopback URLs everywhere: Playwright starts the built apps there itself, locally and in CI, and reuses servers already listening locally. `playwright.config.ts` loads `apps/web/.env` for the runner and the servers. Import the package by bare specifier: a relative path resolves from the process cwd and breaks `next start apps/web` from the repo root.

The `dev` scripts and the e2e workflow's `WEB_APP_URL` must stay literal; `packages/portless-env/src/apps.test.ts` asserts they match the registry.

## Conventions & gotchas

### Forms

- **@tanstack/react-form** (NOT react-hook-form). The form kit lives in `@repo/ui`: `useAppForm` from `hooks/use-app-form` takes a schema and a `run(values)` that resolves to `null` or a failure, and returns the form with its bound `field.TextField` plus the `submission` the `AppForm` shell and `SubmitButton` from `compositions/app-form` render. It owns the validation recipe, the pending state, the double-submit latch and the form alert; `useSubmission` is the same request state for a button outside a form, and `withFieldGroup` shares a group of fields between forms. Auth forms call `useAuthForm` from `apps/web/src/hooks/use-auth-form.ts`, which only maps a Better Auth result through `authRequest`; auth buttons use `AuthActionButton` from `apps/web/src/components/auth-action-button.tsx`.
- Schemas are the single source of validation: no HTML `required` or `minLength`; keep `noValidate` on the form, `type="email"` for keyboard hints, and `type="submit"` on submit buttons. Derive `aria-required` from the field schema and subscribe to form-derived state through `useSelector(form.store, selector)` or `form.Subscribe`.
- Validate on submit, then on every change (`revalidateLogic()` with `onDynamicAsync: schema`), never on blur; show an error whenever the field is invalid, focus the first invalid field on a failed submit (`id={form.formId}` plus `focusFirstInvalidField(formApi.formId)`), report submit failures in `FormAlert` rather than a toast, and keep submit enabled except while submitting. The six rules, with the one-field exception, are in [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md#forms). `field.TextField` implements them; call sites pass a label, an input `type`, an `autoComplete` purpose and a `description` for any rule people can't guess.
- Field primitives from `@repo/ui`: `Field`, `FieldGroup`, `FieldLabel`, `FieldError`.
- **Never** put `field` in a `useEffect` / `useCallback` dependency array; it's a new object every render. Use `field.form.setFieldValue(field.name, value)` with stable refs.

### Auth

- `@repo/auth/policy` owns the field rules as zod schemas: `email`, `name`, `newPassword`, `existingPassword` and `username`, each rule's helper text in its `.description`. Web form schemas, api bodies and `createAuth` read them. `username` is opt-in: `createAuth` loads no username plugin, so a repo that wants usernames passes `username()` with `USERNAME_LENGTH` in `extraPlugins` and adds the plugin's columns; no form or route retypes a length or its copy. `existingPassword` only requires a value, so raising the minimum never locks an account out at a form.
- Passwords are 12 to 128 characters and names 3 to 32, enforced by `createAuth` as well as the forms. Sessions expire after 7 days.
- The Better Auth handler is mounted in `web` at `apps/web/src/app/api/auth/[...all]/route.ts` (`basePath: "/api/auth"` in `packages/auth/src/server.ts`).
- `web` uses `@repo/auth/client` → calls same-origin `/api/auth`. `landing` has no auth integration.
- `api` consumes the auth instance from `@repo/auth/server` (Prisma adapter from `@repo/db`) for session lookup, wired into `createApp` in `apps/api/src/app.ts`; it does not serve the auth routes and sends no email, so it reads none of `MAIL_TRANSPORT`, `RESEND_API_KEY` and `FROM_EMAIL`.
- `BETTER_AUTH_SECRET` must be **identical** across `apps/api/.env` and `apps/web/.env`; both validate sessions against it.
- `createAuth` requires `email`: the mailer plus the web URLs its emails link to. `web` builds it; `packages/auth` knows no web route. Email verification is always required.
- Mail is a port. `createTransport` in `@repo/transactional/transport` returns the Resend transport, and throws without `RESEND_API_KEY`, unless `MAIL_TRANSPORT=outbox` selects the outbox, which writes each message to a file that `readOutbox` and the e2e `waitForEmail` helper read. Nothing else constructs a Resend client. `packages/transactional/src/transport.ts` is written by `standy sync`; change it in the standard.

### Routes

- `apps/web/src/lib/routes.ts` lists every web path with its access: `guest` (signed-in visitors are sent home), `signed-in` (the path and everything under it need a session) or `public`. The proxy, links, redirects, `requireSession` call sites and the URLs in auth emails read it; add a page there, not as a string literal.
- `/reset-password` is `public`, never `guest`: a reset link has to open for someone who still holds a session.

### Root layouts

- Both Next apps render `SkipLink` from `@repo/ui/compositions/skip-link`, put `MAIN_CONTENT_ID` from `@repo/ui/lib/main-content` on the element it jumps to, and re-export a viewport from `@repo/ui/lib/viewport`: `viewport` in `web`, which follows the system theme, and `lightViewport` in `landing`, which is light only.
- Both `next.config.ts` files spread `baseNextConfig("<app>")` from `@repo/config-next`, a synced package: the compiler and navigation flags, the security headers and the dev origins. An app's own `experimental` settings go in its second argument.

### Errors

- Log a caught error as `log.error({ error: serializeError(error), message })` with `serializeError` from `@repo/observability`: evlog writes an `Error` held in a field, or in another error's `cause`, as `{}`. Client code calls `reportError(error)` from the app's `lib/observability-client.ts`.
- `error.tsx`, `global-error.tsx` and `not-found.tsx` in both Next apps render `RouteError`, `GlobalError` and `NotFoundPage` from `@repo/ui/compositions`; the app file passes its copy, its layout classes and `reportError`.
- The web proxy answers a failed session lookup with an uncached 503. It never treats an auth outage as signed out.

### API

- Routes versioned under `/api/v1/*`. Health at `/healthz`, `/readyz`.
- The api is health plus one authenticated example, `GET /api/v1/me` in `apps/api/src/routes/v1/me.ts`. No app calls the api: `web` does every account operation through `authClient`. Copy the example for a new resource instead of restating a Better Auth endpoint.
- Hono app uses `@repo/observability` (evlog) for logging + `@hono/zod-openapi`.
- Build via **tsdown** (NOT tsc); outputs to `dist/`.

### Prisma

- `prisma.config.ts` uses `process.env.DATABASE_URL ?? ""` (not `env("DATABASE_URL")`) so `prisma generate` works in CI without database credentials.
- `@repo/db` exports `createPrismaClient(databaseUrl)` and holds no client. `api` builds its client at module scope in `apps/api/src/lib/db.ts`; `web` builds it on first use behind `getPrisma()` in `apps/web/src/lib/db.ts`, because `next build` evaluates server modules without a database URL; the e2e runner builds its own in `tests/e2e/helpers/database.ts`.
- `turbo.json` lists `^db:generate` and `db:generate` in the `dependsOn` of every task that reads source, so `prisma generate` finishes before any package that depends on `@repo/db` builds, typechecks, lints or tests.

### Tooling

- Linter: **oxlint**, config in `.oxlintrc.json` via `oxlint-config-awesomeness`.
- Formatter: **oxfmt**, config in `.oxfmtrc.json`. Sorts Tailwind classes and imports.
- Pre-commit: Husky + lint-staged runs `oxlint` on JS/TS files and `oxfmt` on JS/TS/JSON/MD.
- Bundler for `api`: **tsdown**. Next.js apps use Turbopack in dev.
- Path alias: `@/*` → `src/*` in every app and package.

### Turbo cache keys

`build.env` is sensitive to: `AUTH_ALLOWED_HOSTS`, `BETTER_AUTH_SECRET`, `CORS_ORIGINS`, `DATABASE_URL`, `EXPOSE_TESTING_API`, `NEXT_PUBLIC_WEB_APP_URL`, `TRUSTED_ORIGINS`, `WEB_APP_URL`. Changing any of these invalidates build cache.

## Environment

Each package loads env vars from **its own** directory; there is no root `.env`.

```bash
cp apps/api/.env.example apps/api/.env
cp apps/landing/.env.example apps/landing/.env
cp apps/web/.env.example apps/web/.env
cp packages/db/.env.example packages/db/.env
```

Each app parses one env schema: `apps/api/src/lib/env.ts` as the process starts, `apps/web/src/lib/env.ts` on first use, which `instrumentation.ts` triggers at boot. Both spread `authEnv.shape` from `@repo/auth/env-config`, the variables the auth package owns, and hand the parsed values to `envAuthConfig(env)` and `createPrismaClient`. No module under `packages/*/src` reads `process.env`, except `packages/db/src/seed.ts`, a script, and the `NODE_ENV` default in the synced `packages/observability/src/config.ts`.

`apps/landing` reads one build-time variable, `NEXT_PUBLIC_WEB_APP_URL`, and nothing at runtime. Key variables:

- `DATABASE_URL`: PostgreSQL connection string (matches `docker-compose.yml`: `postgres://acme:acme123@localhost:5432/acme`); `web` and `api` both refuse to boot without it
- `BETTER_AUTH_SECRET`: min 32 chars; identical across api and web
- `CORS_ORIGINS` / `TRUSTED_ORIGINS`: comma-separated allowed origins
- `WEB_APP_URL`: web origin; secure-cookie switch, Better Auth's base URL fallback, the base of auth email links and the web `metadataBase`, validated by the `authEnv` fragment of `@repo/auth/env-config` in each app's env schema (portless fills it in dev)
- `AUTH_RATE_LIMIT`: optional; `off` turns Better Auth's rate limiting off in a production build, which the e2e servers set
- `MAIL_TRANSPORT` / `RESEND_API_KEY` / `FROM_EMAIL`: web only; `MAIL_TRANSPORT=outbox` for dev and e2e, otherwise `RESEND_API_KEY` is required at boot

Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`.

## CI (GitHub Actions)

Three workflows are checked in: `check.yml` (one job running the secret scan, formatting, dead-code analysis, lint, typecheck and unit tests), `e2e.yml`, and `react-doctor.yml` (pull requests only). Validation runs on pull requests, a weekly schedule and manual dispatch, never on pushes to `main`. `standy standards --for .github/workflows/check.yml` prints the rules they follow.

## Notable decisions

- **acme is the template.** Sibling repos (localcine, collabtime, frow, easeia) inherit every shared standard from here. Change acme first, then propagate; see `~/dev/standy/standards.md`.
- **Prisma client field** of `prisma.config.ts` deliberately falls back to `""` to keep CI green without secrets.
- **pnpm 11 + Node 24** are the minimums (engines).
- **Internal packages are source-only.** Every `packages/*` manifest exports `./src/*`; none has a `build` script, a `dist` or tsdown. Only the three apps build: the Next apps transpile the packages and `apps/api` bundles them with tsdown.
- **No `@repo/tailwind-config` package.** Tailwind v4 reads tokens directly from `packages/ui/src/styles/globals.css` via the `@theme` directive; shared base styles also live there.
- **base-ui (not Radix)** is the primitive layer. Wrappers in `@repo/ui` stay free of spurious `"use client"` directives.
- **landings expose `lib/urls.ts`** with a `webAppUrl()` helper; never hardcode production URLs in marketing pages.

## References

- Conventions: [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md)
- standy (cross-repo standards + checks): `~/dev/standy`
- Portless: <https://www.npmjs.com/package/portless>
- Better Auth: <https://www.better-auth.com>
- Turborepo: <https://turborepo.com>
- Hono: <https://hono.dev>
- React Email: <https://react.email>

## Design-system linting

Run `pnpm lint` after changes and fix every error. `oxlint.config.ts` registers `@shadcn/lint` and enforces all six rules as errors: component contracts, known Tailwind classes, static component class names, semantic colors, theme or scale values, and class-based styling. Use CSS custom properties for runtime geometry and named theme tokens for custom values. Shared primitives in `packages/ui/src/components` retain the upstream shadcn Base Nova APIs and own their internal styles. Product adapters belong in `packages/ui/src/compositions`; use `FormFieldError` there for arbitrary validator values. Import `buttonVariants` from the button module and `toast` directly from Sonner. Keep semantic headings inside CardTitle at call sites. Run `pnpm check:shadcn` to detect source or CSS-contract drift. The `utils.test.ts` allowance for `foo`, `bar`, and `baz` exercises opaque class merging; those names are not production CSS. Add component variants for appearance changes and retain layout classes at call sites.
