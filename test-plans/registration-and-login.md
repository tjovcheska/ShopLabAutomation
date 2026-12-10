# Test plan: registration and login

Scope: `/register`, `/login`, logout, the `?next=` redirect, the session cookie, and the API endpoints
`POST /api/v1/auth/register` and `POST /api/v1/auth/login`. All other features (cart, checkout, admin…) are **paused**; they
stay in `../test-plan.md`.

Sources: ShopLab docs (README, LOCATORS.md), the source in `../ShopLab/src` (`lib/auth-actions.ts`, `lib/validation/auth.ts`,
`lib/auth.ts`, `app/login`, `app/register`), and the running app at http://localhost:3000. It was reachable on 2026-12-10, but
test hooks are **off**: `/api/test/health` returns 404. **(probed)** means checked against the live app.

## How the feature behaves (confirmed)

- **Email** is trimmed and lowercased on both register and login (`registerSchema`/`loginSchema`). `ALICE@shoplab.test` logs in **(probed)**.
- **Register rules** (the same in the UI and the API): full name required (trimmed); email "Email is required." / "Enter a valid email address.";
  password "Password must be at least 8 characters." / "Password must contain at least one number."; UI only:
  "Please confirm your password." / "Passwords do not match.". The password hint is "At least 8 characters, including a number.".
- **Register form:** `noValidate`. On submit the browser validates first. If anything is invalid, the server action never runs and the errors
  update **live as the user types**. A server error (`EMAIL_TAKEN`) is shown on the **email field**: "An account with this email already exists.".
  Success sets the `shoplab_session` cookie and redirects to `next`, or to `/account`.
- **Login form:** `noValidate`. An empty or malformed email, or an empty password, gives "Enter your email and password.". A wrong password **and** an
  unknown email give the same "Invalid email or password." (on purpose). While submitting, the button reads "Logging in…".
- **`next`:** `safeRedirectPath` accepts only paths starting with `/`, and refuses `//…` and `/\…`; anything else falls back to `/account`
  **(probed: `//evil.example`, `https://evil.example`, `/\evil.example` all become `value="/account"`)**. With a `next`, `/login` shows
  "Please log in to continue.". "Create an account" and "Log in" links carry `next` across.
- **Logged-in users** opening `/login` or `/register` are redirected to `next`, or to `/account` **(probed 307)**.
- **Logout** clears the cookie and redirects to `/`.
- **Session cookie** `shoplab_session`: HttpOnly, SameSite=Lax, not Secure, path `/`, 7 days. The same signed token is accepted as `Authorization: Bearer`.
- **API:** register → 201 `{token, tokenType:"Bearer", expiresIn:604800, user:{id,email,name,role}}`; login → 200 with the same shape; wrong credentials → 401
  `INVALID_CREDENTIALS` "Invalid email or password."; bad body → 400 `VALIDATION_ERROR` / `INVALID_JSON`; taken email → 409 `EMAIL_TAKEN`.

## Existing coverage (not repeated)

| Spec | Covers |
| --- | --- |
| `01-no-pom` / `02-pom` | UI: Alice logs in → "Welcome back, Alice Anderson!"; wrong password → "Invalid email or password." |
| `07-login-api` | API: Alice 200 + `AuthResponseSchema`; wrong password and unknown email → 401 |
| `05`/`06` | use `registerNewCustomer()` as setup only (registration itself is never asserted) |

---

## Test cases

### API: `tests/08-auth.api.spec.ts`

### 1. Registering through the API returns 201 and a token that works
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: new user: name "API Customer", `uniqueEmail('api')`, password `Password123`
- Tags: @smoke, @auth, @api
- Steps:
  1. `POST /auth/register {name, email, password}`
     → 201; the body matches a **strict** `AuthResponseSchema` (no extra keys, so no password or hash leaks); `user.role` "customer"; `expiresIn` 604800
  2. `GET /cart` with `Authorization: Bearer <token>`
     → 200 `{"items":[],"itemCount":0,"subtotalCents":0}`
  3. `POST /auth/login` with the same email and password
     → 200, `user.id` equals the id from step 1

### 2. Register normalises the email to trimmed lowercase
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: new user, email `"  " + uniqueEmail('Case').toUpperCase() + "  "`
- Tags: @regression, @auth, @api
- Steps:
  1. Register with the padded upper-case email
     → 201; `user.email` is trimmed and lowercased
  2. Log in with the lowercase email, then with the upper-case one
     → 200 both times

### 3. Registering a taken email returns 409, whatever its case
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: Alice's email (the request fails, nothing is created)
- Tags: @regression, @auth, @api
- Steps:
  1. Register `alice@shoplab.test`
     → 409 `{"error":{"code":"EMAIL_TAKEN","message":"An account with this email already exists."}}`
  2. Register `ALICE@SHOPLAB.TEST`
     → 409 `EMAIL_TAKEN` (because of lowercasing)

### 4. Register validation returns one message per field (data-driven)
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: unique emails; only the boundary-pass case creates a user
- Tags: @regression, @auth, @api, @validation
- Steps (each → 400 `VALIDATION_ERROR` "Request validation failed.", `details.fields`):
  1. `name: "   "` → `fields.name` "Full name is required."
  2. `email: ""` → "Email is required."; `email: "not-an-email"` → "Enter a valid email address."
  3. `password: "Passwo1"` (7 characters) → "Password must be at least 8 characters."
  4. `password: "Password"` (no digit) → "Password must contain at least one number."
  5. `{}` → `fields` has `name`, `email` and `password`
  6. Boundary pass: `password: "Passwor1"` (exactly 8 characters, with a digit) → 201

### 5. Register cannot create an admin
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: new user with an extra `role: "admin"` in the body
- Tags: @regression, @auth, @api, @security
- Steps:
  1. `POST /auth/register {name, email, password, role:"admin"}`
     → 201 with `user.role` "customer" (or 400 if unknown keys are rejected, **to confirm**; never "admin")

### 6. Register and login reject a body that is not JSON
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: none
- Tags: @regression, @auth, @api, @validation
- Steps:
  1. `POST /auth/register` and `POST /auth/login` with raw body `{oops` and `content-type: application/json`
     → 400 `{"error":{"code":"INVALID_JSON","message":"The request body must be valid JSON."}}` **(probed for login)**

### 7. Login validation and email case
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth, @api
- Steps:
  1. `{"email":"bad"}` → 400 `VALIDATION_ERROR`; `fields.email` "Enter a valid email address."; `fields.password` present **(probed)**
  2. `{"email":"alice@shoplab.test","password":""}` → 400, `fields.password` "Password is required."
  3. `{"email":"ALICE@shoplab.test","password":"Password123!"}` → 200 **(probed)**
  4. Correct email, password with different case `password123!` → 401 `INVALID_CREDENTIALS` (passwords are case-sensitive)

### 8. Login returns the right role for each seeded account
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: `users.alice`, `users.bob`, `users.admin` (to add); read-only
- Tags: @regression, @auth, @api
- Steps:
  1. Log in as each user → 200; `user` = Alice `{id:1, role:"customer"}`, Bob `{role:"customer"}`, admin `{id:3, name:"Admin User", role:"admin"}` **(probed)**

### 9. A login token authorises protected endpoints; a missing or tampered token does not
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: Alice (read-only GETs)
- Tags: @smoke, @auth, @api, @permissions
- Steps:
  1. `GET /orders` with Alice's token → 200, contains SL-000001 and SL-000002
  2. No header → 401 `UNAUTHORIZED` "Authentication required. Send the session cookie or an Authorization: Bearer <token> header." **(probed)**
  3. Token with the last character of the signature changed, and `Bearer garbage` → 401 "Invalid or expired bearer token." **(probed for garbage)**
  4. The token sent as cookie `shoplab_session=<token>` → 200 (cookie auth)

### UI: login: `tests/09-login.spec.ts` (logged out; sessions are never shared)

### 10. A guest sent to log in returns to the page they asked for
- Layer: UI      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @smoke, @auth
- Steps:
  1. `goto('/cart')`
     → URL `/login?next=%2Fcart`; "Please log in to continue." is visible
  2. Log in as Alice
     → URL `/cart`; header link "Account" and "Log out" are visible

### 11. An unknown email gets the same error as a wrong password
- Layer: UI      File: tests/09-login.spec.ts
- User/data: `nobody-<ts>@example.test`
- Tags: @regression, @auth, @security
- Steps:
  1. Log in with an unknown email and `Password123!`
     → the form alert (`form 'Log in' → alert`) reads exactly "Invalid email or password."; URL `/login`; the header still shows "Log in"

### 12. An empty or malformed form is refused before any credentials are checked (data-driven)
- Layer: UI      File: tests/09-login.spec.ts
- User/data: none
- Tags: @regression, @auth, @validation
- Steps (wait for `html[data-hydrated="true"]` first):
  1. Both fields empty → the alert says "Enter your email and password."
  2. Email `alice` with a password → same message
  3. A valid email with an empty password → same message
  4. In every case: URL `/login`; no session cookie in `context.cookies()`

### 13. Login ignores email case and surrounding spaces
- Layer: UI      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth
- Steps:
  1. Email `"  ALICE@shoplab.test  "`, correct password
     → `/account`, "Welcome back, Alice Anderson!"

### 14. An unsafe `next` cannot redirect away from ShopLab (data-driven)
- Layer: UI      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth, @security
- Steps (for `next` = `//evil.example`, `https://evil.example`, `/\evil.example`, `javascript:alert(1)`):
  1. `goto('/login?next=<encoded>')`, log in
     → URL is `http://localhost:3000/account`; no request to `evil.example` (`page.on('request')`)

### 15. Logging out ends the session
- Layer: UI      File: tests/09-login.spec.ts
- User/data: a new customer (registered in setup, so parallel tests do not share a session)
- Tags: @regression, @auth
- Steps:
  1. "Log out" (`logout-button`)
     → URL `/`; the header shows the "Log in" link; no `shoplab_session` cookie
  2. `goto('/account')`
     → `/login?next=%2Faccount`
  3. Browser back to `/account`
     → still redirected to login (no cached private page)

### 16. A logged-in user who opens /login is redirected
- Layer: UI      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth
- Steps:
  1. After logging in, `goto('/login')` → `/account`
  2. `goto('/login?next=%2Fcart')` → `/cart`
  3. `goto('/register')` → `/account`

### 17. The session survives a reload and a new tab, and the cookie is HttpOnly
- Layer: UI      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth, @security
- Steps:
  1. Log in, reload → still on `/account`, the welcome text is shown
  2. `context.newPage()` → `/account` opens without logging in again
  3. `context.cookies()` → `shoplab_session` has `httpOnly: true`, `sameSite: "Lax"`, `path: "/"`, an expiry about 7 days ahead
  4. `page.evaluate(() => document.cookie)` does not contain `shoplab_session`

### 18. An admin logs in and can open the admin area; a customer cannot
- Layer: UI      File: tests/09-login.spec.ts
- User/data: `users.admin`, Alice (read-only)
- Tags: @regression, @auth, @permissions
- Steps:
  1. Admin logs in → `/account`; `goto('/admin')` → 200, the dashboard is shown (heading **to confirm**)
  2. Alice logs in; `goto('/admin')` → 403, heading level 1 "Access denied" **(probed 403)**

### UI: registration: `tests/10-register.spec.ts`

### 19. A new customer registers and is logged in on the account page
- Layer: UI      File: tests/10-register.spec.ts
- User/data: name "New Customer", `uniqueEmail('customer')`, `Password123`
- Tags: @smoke, @auth
- Steps:
  1. `/register`, fill in all four fields, "Create account"
     → URL `/account`; "Welcome back, New Customer!"; `account-email` shows the email; the header shows "Log out" and "Cart, 0 items"

### 20. A customer who registered can log out and log in again
- Layer: UI      File: tests/10-register.spec.ts
- User/data: same as 19 (registered in the test)
- Tags: @smoke, @auth
- Steps:
  1. Register, then "Log out" → `/`
  2. `/login` with the same email and password → `/account`, "Welcome back, New Customer!"

### 21. Submitting an empty form shows every error without calling the server
- Layer: UI      File: tests/10-register.spec.ts
- User/data: none
- Tags: @regression, @auth, @validation
- Steps (after hydration):
  1. Record POST requests to `/register`; click "Create account"
     → Full name "Full name is required."; Email "Email is required."; Password "Password must be at least 8 characters."; Confirm password
       "Please confirm your password."; all four have `aria-invalid="true"`; **no** Server Action POST was sent; URL `/register`

### 22. Each invalid field shows its own message (data-driven)
- Layer: UI      File: tests/10-register.spec.ts
- User/data: otherwise valid data, with one field wrong at a time
- Tags: @regression, @auth, @validation
- Steps (check with `toHaveAccessibleDescription` on the field, and that the other fields are not `aria-invalid`):
  1. Email `bad@` → "Enter a valid email address."
  2. Password `Passwo1` (7 characters) → "Password must be at least 8 characters."
  3. Password `Password` → "Password must contain at least one number."
  4. Confirm password `Password124` → "Passwords do not match."
  5. Name `"   "` → "Full name is required."

### 23. "Passwords do not match" shows together with other errors
- Layer: UI      File: tests/10-register.spec.ts
- User/data: none
- Tags: @regression, @auth, @validation
- Steps:
  1. Empty name, email `bad`, password `Password123`, confirm password `Password999` → submit
     → name, email **and** "Passwords do not match." are all shown at once

### 24. After a failed submit, errors clear as the user fixes each field
- Layer: UI      File: tests/10-register.spec.ts
- User/data: none
- Tags: @regression, @auth, @dynamic
- Steps:
  1. Submit an empty form → 4 errors
  2. Type a valid name → the name error disappears without resubmitting; the others remain
  3. Type `Pass1` into Password → the message changes to "Password must be at least 8 characters."; complete it to `Password123` → it clears
  4. Confirm password `Password12` → "Passwords do not match."; fix it → it clears

### 25. Registering a taken email shows the error on the email field and keeps the input
- Layer: UI      File: tests/10-register.spec.ts
- User/data: `ALICE@shoplab.test` (mixed case; nothing is created)
- Tags: @regression, @auth
- Steps:
  1. Valid name and passwords, email `ALICE@shoplab.test` → submit
     → Email `aria-invalid="true"`, description "An account with this email already exists."; URL `/register`; name and email still filled in;
       no session cookie

### 26. The password field shows its hint and masks the input
- Layer: UI      File: tests/10-register.spec.ts
- User/data: none
- Tags: @regression, @auth, @a11y
- Steps:
  1. `getByLabel('Password', { exact: true })` → accessible description contains "At least 8 characters, including a number."; `type="password"`
  2. Confirm password → `type="password"`; Email → `type="email"`, `autocomplete="email"`

### 27. Registration keeps `next` and returns the new customer to it
- Layer: UI      File: tests/10-register.spec.ts
- User/data: new customer
- Tags: @regression, @auth
- Steps:
  1. `goto('/cart')` → `/login?next=%2Fcart`; click "Create an account"
     → URL `/register?next=%2Fcart`
  2. Register → URL `/cart` (empty cart, "Your cart is empty.")

### 28. The full name is trimmed
- Layer: UI      File: tests/10-register.spec.ts
- User/data: new customer, name `"  Jane Tester  "`
- Tags: @regression, @auth
- Steps:
  1. Register → "Welcome back, Jane Tester!" (no extra spaces)

### 29. A user created through the API can log in through the UI
- Layer: API setup + UI check      File: tests/10-register.spec.ts
- User/data: `newCustomer` fixture (`POST /auth/register`)
- Tags: @regression, @auth
- Steps:
  1. Log in through `/login` with the fixture's credentials
     → `/account`, "Welcome back, <fixture name>!"

### 30. A browser session also authorises the API
- Layer: UI + API check      File: tests/09-login.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @auth, @api
- Steps:
  1. Log in through the UI, then `page.request.get('/api/v1/orders')` (it shares the browser's cookies)
     → 200 with Alice's 2 orders
  2. After "Log out", the same call → 401 `UNAUTHORIZED`

---

## Case count

| Priority | Count | Cases |
| --- | --- | --- |
| `@smoke` | 5 | 1, 9, 10, 19, 20 |
| `@regression` | 25 | the rest |
| **Total** | **30** | 9 API, 20 UI, 1 API setup + UI check |

## Objects to reuse

- `LoginPage` (`open`, `login`, `expectLoginError`), `RegisterPage` (`open`, `fillForm`, `submit`, `register`, `registerNewCustomer`),
  `AccountPage` (`expectLoaded`, `expectWelcomeMessageFor`), `Header` (`expectCartCount`).
- `AuthApi` (`login`, `expectLoggedIn`, `expectInvalidCredentials`), `BaseApi.expectJson/expectStatus`, the `authApi` fixture.
- `users.alice/bob`, `uniqueEmail()`.

## Objects to add or extend

- **`LoginPage`:** scope inputs to `form = getByRole('form', { name: 'Log in' })`; add `continueHint` = `getByText('Please log in to continue.')`,
  `createAccountLink` = `getByRole('link', { name: 'Create an account' })`, `expectRedirectedHere(next)` (URL `/login?next=<encoded>`),
  `expectNoSession()` (no `shoplab_session` cookie). Submit with `getByTestId('login-submit')`; while pending its name is "Logging in…".
- **`RegisterPage`:** **fix** the submit name `'Create account '`, which has a trailing space. Use `getByLabel('Password', { exact: true })` (or `getByTestId('register-password')`)
  instead of `.first()`/`.last()`. Add `fieldFor(field)`, `expectFieldError(field, message)` (`aria-invalid="true"` + `toHaveAccessibleDescription`),
  `expectFieldValid(field)`, `expectFieldErrors(map)`, `logInLink` = `getByRole('link', { name: 'Log in' })` inside the form.
- **`Header`:** `loginLink` = `getByRole('banner').getByRole('link', { name: 'Log in' })`, `accountLink` (`{ name: 'Account' }`),
  `logoutButton` = `getByTestId('logout-button')`; `logout()`, `expectLoggedIn()`, `expectLoggedOut()`.
- **`ErrorPage`** (or `AccessDenied`): `getByRole('heading', { level: 1, name: 'Access denied' })`.
- **`AuthApi`:** `register(user)`, `expectRegistered(response, user)`, `expectEmailTaken`, `expectValidationError(response, fields)`, `expectInvalidJson`,
  `loginRaw(body: string)` for raw-body cases; use a relative path (`auth/login`) instead of the hard-coded `http://localhost:3000/...`.
- **`src/api/schemas.ts`:** `UserSchema`, `AuthResponseSchema` (`.strict()`), `ErrorSchema` `{error:{code,message,details?:{fields?:Record<string,string>}}}`.
- **Fixtures:** `newCustomer` in `base.fixture.ts` (API register → `{name,email,password,token}`); fix the `authApi` `baseURL` to an absolute
  `${BASE_URL}/api/v1/`.
- **Data:** `users.admin = { email: 'admin@shoplab.test', password: 'Admin123!', name: 'Admin User' }`; `src/data/auth.ts` with the validation
  messages above (one place for message strings), plus `invalidRegistrations` and `unsafeNextValues` tables for the data-driven cases.
- **Config:** an `api` project for `*.api.spec.ts` (today `07-login-api` runs in all 5 browser projects). Move 07's cases into case 8's
  file or keep 07 and import from it; don't duplicate.

## Risks

- **Users accumulate:** every registration adds a row, and there is no cleanup without test hooks (off locally). `uniqueEmail()` keeps
  runs independent; `npm run db:seed` clears them.
- **Hydration:** the register form checks input in the browser, so cases 21, 23 and 24 must wait for `html[data-hydrated="true"]`. Before hydration the
  form posts natively and the server returns the errors, which defeats case 21's "no request" check. Typing before hydration is
  kept (LOCATORS.md), clicking is not.
- **Shared accounts:** login tests on Alice only read. Logout (case 15) uses its own user; logging Alice out in one context does not affect
  others (stateless tokens), but keep it isolated anyway.
- **Five browser projects:** cookie attributes (case 17) may be reported differently in WebKit (`sameSite`), so confirm in all projects.

**Possible app issues to raise:**
1. **Logout does not revoke tokens.** Sessions are stateless signed tokens (7 days), so a copied cookie or bearer token keeps working after
   "Log out". Case 30 only proves the *browser* loses it. Intentional for a teaching app? To confirm.
2. **No lockout or rate limit** on repeated failed logins (none found in `authenticate`/`loginAction`). Out of scope unless wanted.
3. **API login without `password`** returns the raw "Invalid input: expected string, received undefined" instead of "Password is required.".
4. **`/login?next=//evil.example` still shows "Please log in to continue."**: an unsafe `next` becomes `/account` (not `null`), so the hint
   shows. Harmless, but inconsistent.

## Open questions

1. Should case 5 expect 201-with-customer or 400 for an unknown `role` key? (The API schema is a plain zod object; unknown keys are
   probably stripped. To confirm.)
2. Is a "no lockout" security case wanted, or should it stay a note?
3. OK to rename `07-login-api.spec.ts` → `08-auth.api.spec.ts` and add the `api` project, or keep lesson file names unchanged?
