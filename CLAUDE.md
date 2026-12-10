# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Playwright + TypeScript test-automation course project ("ShopLab Automation Course"). It tests **ShopLab**, a separate Next.js e-commerce app (`github.com/tjovcheska/ShopLab`) that is *not* in this repo. Tests need ShopLab running at `BASE_URL` (default `http://localhost:3000`). Spec files are numbered by course lesson (`01-no-pom`, `02-pom`, `03-timeouts`, … `07-login-api`); new lessons follow the same `NN-topic.spec.ts` pattern.

## Commands

```bash
npm ci && npx playwright install            # setup
npx playwright test                          # all tests, all 5 projects (npm test)
npx playwright test tests/02-pom.spec.ts     # one file
npx playwright test -g "successfull api login"   # one test by title
npx playwright test --project=chromium       # one browser
npx playwright test --grep @smoke            # by tag (@smoke, @regression, @existing-customer, …)
npx playwright test --ui | --debug | --headed
npx playwright show-report                   # HTML report
npm run allure:serve                         # Allure report from allure-results/
```

There is no lint, build, or tsconfig step — Playwright transpiles TS directly.

Projects: chromium, firefox, webkit, Mobile Chrome (Pixel 5), Mobile Safari (iPhone 12). Locally all five run by default; use `--project` to narrow.

## Architecture

- **Fixtures are the entry point for tests.** Two layered fixture files in `src/fixtures/`:
  - `base.fixture.ts` — extends Playwright's `test` with API clients (`authApi`).
  - `pages.fixture.ts` — extends `base.fixture` with one fixture per page object (`loginPage`, `productsPage`, `checkoutPage`, …).
  Specs import `test` from one of these (not from `@playwright/test`, except the deliberately POM-less `01-no-pom.spec.ts`). Adding a page object means registering it in `pages.fixture.ts`.
- **Page objects** (`src/pages/`) extend `BasePage`, which exposes `page`, `goto(path)` and a shared `header` component. Locators are `readonly` fields built in the constructor using role/label-based selectors (`getByRole`, `getByLabel`, `getByTestId`). Assertions live in page objects as `expect*` methods (e.g. `expectLoginError`, `expectProductCount`) — specs call these rather than using `expect` directly.
- **Components** (`src/components/`) are reusable UI pieces shared across pages (Header, ProductCard, CustomSelect, DatePicker, PaymentFrame). `PaymentFrame` targets the card form inside an iframe via `frameLocator`.
- **API layer** (`src/api/`): `BaseApi` provides `expectStatus` and `expectJson(response, status, zodSchema)` which validates bodies with **zod** and throws readable per-field errors. Subclasses (e.g. `AuthApi`) define zod schemas and `expect*` helpers.
- **Test data**: seeded users in `src/utils/users.ts` (alice, bob — these exist in ShopLab's seed DB), test cards in `src/data/cards.ts`, `uniqueEmail()` for UI registration, and date helpers in `src/utils/dates.ts` for the checkout date picker (local-timezone, business-day aware).
- **Allure annotations**: every test begins with `epic/feature/story/severity/description` calls from `allure-js-commons`; keep this convention in new tests. Group sub-flows with `test.step`.

## CI (`.github/workflows/playwright.yml`)

Checks out ShopLab alongside this repo, runs `prisma migrate deploy && prisma db seed && npm run build`, starts it, waits on `/api/test/health`, then runs tests in **4 shards** with `CHAOS_DELAY_MS=0` / `CHAOS_FLAKY_PERCENT=0` and `TEST_HOOKS_ENABLED=true` (ShopLab env knobs — locally, flakiness/delays may be enabled in ShopLab). On CI: retries=2, workers=1, `forbidOnly`, blob reporter; a `merge-reports` job combines shards into HTML + single-file Allure reports.

## Gotchas

- Base URLs come from `src/utils/env.ts` (derived from `BASE_URL`); API objects use paths relative to `/api/v1/`. Specs named `*.api.spec.ts` run only in the browserless `api` project.
- `BasePage.goto()` waits for `html[data-hydrated="true"]` before returning — needed so client-side validation runs instead of a server form post.
- Test hooks (`/api/test/*`) are off locally (`TEST_HOOKS_ENABLED`), so new users are created via public `POST /auth/register` (`newCustomer` fixture) and pile up; `npm run db:seed` in ShopLab clears them.
