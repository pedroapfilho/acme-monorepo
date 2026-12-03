---
title: 'password-reset e2e hangs on sign-in after the reset in a local run'
severity: 'minor'
---

### Expected Behavior

The sign-in after a password reset resolves and `tests/e2e/auth-email/password-reset.spec.ts` passes locally as it does in CI.

### Current Behavior

The test reaches `/login?message=password-reset-success`, fills the form and clicks Sign in. The button stays on "Signing in…" and `page.waitForURL("/dashboard")` times out after 30s. It failed 4 of 4 runs on main at 1afe235; the other 64 Chromium specs pass.

### Possible Solution

Not investigated. Either the sign-in request never settles after a reset, or the spec depends on local state.

### Minimal Reproducible Example

Fresh Postgres 18, `pnpm db:push`, `pnpm build`, then `pnpm exec playwright test --project=chromium tests/e2e/auth-email/password-reset.spec.ts --repeat-each=4`.

### Context

Found while verifying a UI audit branch; the failure reproduces without that branch.
