# ShopLab test plan

Planned on 2026-12-10 from the running app (http://localhost:3000), ShopLab's docs (`../ShopLab/README.md`,
`docs/COURSE-MAP.md`, `docs/LOCATORS.md`, `docs/CHAOS.md`), its OpenAPI document and source, and the existing suite
(`tests/01`–`tests/07`). Facts marked **(probed)** were checked against the live app with read-only GET requests.
POST `/auth/login` was also used, because it only returns a stateless signed token. Anything I could not confirm is marked
**to confirm**.

## 0. Environment at planning time

| Check | Result |
| --- | --- |
| App reachable | Yes: `GET /` returns 200, and the API answers. |
| `GET /api/test/health` | **404** `{"error":{"code":"NOT_FOUND","message":"Not found."}}`. `TEST_HOOKS_ENABLED` is off, so `/api/test/reset`, `/users`, `/products` and `/login-as` are unavailable locally. |
| Chaos | `/chaos` shows delay 0 ms and flaky 0 % (env defaults). `?delay=1000` on `/api/v1/categories` took 1.02 s **(probed)**. |
| Seed drift | **Bob's cart holds 4 items** (Ceramic Mug ×1, Clean Code Patterns ×2, 4K Monitor ×1) that the seed does not create **(probed)**. Shared accounts are already dirty. Alice's cart is empty. |

The plan follows the repo's conventions: flat `tests/NN-topic.spec.ts`, the `test` imported from `src/fixtures/*`, and the Allure
`epic/feature/story/severity/description` header with `test.step` for each sub-flow. API-only specs are named
`*.api.spec.ts`, so a browser-less `api` project can run them once instead of five times (see section 5).

## 1. Features, pages and endpoints discovered

**Pages** (guest status **probed**):

| Path | Guest | Customer | Admin | Notes |
| --- | --- | --- | --- | --- |
| `/`, `/products`, `/products/all`, `/products/[slug]`, `/search?q=`, `/size-guide`, `/popup/share`, `/chaos`, `/api-docs`, `/embed/payment` | 200 | 200 | 200 | `/products/does-not-exist` → 404 "Page not found" |
| `/login`, `/register` | 200 | 307 → `/account` | | |
| `/account`, `/account/orders`, `/account/wishlist`, `/cart`, `/checkout`, `/orders/[id]` | 307 → `/login?next=<path>` | 200 (`/orders/[id]` of another user → **404**) | | `/checkout` redirects to `/cart` when the cart is empty or has a stock problem (source) |
| `/admin`, `/admin/orders`, `/admin/products` | 307 → `/login?next=…` | **403** "Access denied" | 200 | `/admin/products/export` → 403 for a guest, `text/csv` for an admin |

**REST API** `/api/v1` (17 operations, from OpenAPI):

| Endpoint | Access | Statuses |
| --- | --- | --- |
| `POST /auth/login`, `POST /auth/register` | public | 200/201, 400, 401, 409 |
| `GET /products` (q, category[], minPrice, maxPrice, inStock, sort, page, pageSize) | public | 200, 400 |
| `GET /products/{id}`, `GET /products/{id}/reviews`, `GET /categories` | public | 200, 400, 404 |
| `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}` | admin | 201/200/204, 400, 401, 403, 404, 409 |
| `GET /cart`, `POST /cart/items`, `PATCH /cart/items/{id}`, `DELETE /cart/items/{id}` | customer | 200/201/204, 400, 401, 404, 409 |
| `GET /orders`, `POST /orders`, `GET /orders/{id}` | customer (admin can read any order) | 200/201, 400, 401, 404, 409 |
| `POST /products/{id}/reviews` | customer | 201, 400, 401, 404, 409 |

**Error codes confirmed** (probed or read from the source): `VALIDATION_ERROR` "Request validation failed." with
`details.fields`, `INVALID_JSON` "The request body must be valid JSON.", `UNAUTHORIZED` ("Authentication required. Send the session cookie or an Authorization: Bearer <token> header."
or "Invalid or expired bearer token."), `FORBIDDEN` "Admin access required.", `INVALID_CREDENTIALS`, `EMAIL_TAKEN`,
`NOT_FOUND`, `INSUFFICIENT_STOCK`, `CART_EMPTY`, `PAYMENT_DECLINED`, `INVALID_SHIPPING`, `INVALID_DELIVERY`, `SLUG_TAKEN`,
`PRODUCT_HAS_ORDERS`, `ALREADY_REVIEWED`, `CANNOT_CANCEL`, `CHAOS_FLAKY`.

**Seed facts used below** (probed): 40 products (5 categories × 8). 5 are out of stock: Smart Watch (4), Electric Kettle (13),
Wool Beanie (21), Web Accessibility Handbook (27), Resistance Bands (37). 35 are in stock. Cheapest is Jump Rope ($8.99).
Classic T-Shirt id 17 costs $19.99 with stock 100, Ceramic Mug id 15 costs $12.00 with stock 60, and 4K Monitor id 8 costs
$349.00 with stock 3. Alice owns SL-000001 (id 1, shipped) and SL-000002 (id 2, paid). Bob owns SL-000003 and SL-000004
(both paid). Product 1, Wireless Headphones, has 2 reviews (Bob 4★, Alice 5★). Product 8 has none. Standard shipping costs
$4.99 and express $14.99.

## 2. What already exists and the gaps

| Existing spec | Covers |
| --- | --- |
| 01/02 | UI login success and wrong password; search "mug" opens Ceramic Mug |
| 03 | navigation and fixture timeouts with `?delay=6000` |
| 04 | strict mode on "Add to cart" (12 buttons); search filters for "mug" |
| 05 | hover category menu → Books filter; avatar upload for a new customer |
| 06 | Size guide new tab; payment iframe declined → approved (stops **before** Review / Place order) |
| 07 | `POST /auth/login` 200 and 401 |

**Main gaps:** registration (UI and API); the cart (UI and API); finishing checkout (Review step, Place order, order
confirmation); order history, cancel and invoice; all of the cart/orders/products/reviews API; role-based access (guest,
customer, admin, both UI and API); the admin area; wishlist and reviews; sorting, price/stock filters, pagination, Quick
view, infinite scroll and autocomplete on the catalog; error paths with chaos or `page.route`; 3-D Secure.

---

## 3. Test cases

Priority: **P1** = `@smoke` (proves the feature works at all). **P2** = `@regression`, important. **P3** = `@regression`, nice to have.

### API: authentication (`tests/08-auth.api.spec.ts`)

### 1. API-AUTH-01 (P1) Registering through the API returns a working customer token
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: new user, `uniqueEmail('api')`, password `Password123`
- Tags: @smoke, @api, @auth
- Steps:
  1. `POST /auth/register` `{name, email, password}`
     → 201, matches `AuthResponseSchema`, `user.role` = `customer`, `user.email` = the email sent, `expiresIn` = 604800
  2. `GET /cart` with `Authorization: Bearer <token>`
     → 200 `{"items":[],"itemCount":0,"subtotalCents":0}`

### 2. API-AUTH-02 (P2) Registering with an existing email returns 409 EMAIL_TAKEN
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: `alice@shoplab.test` (the request fails, so Alice's data does not change)
- Tags: @regression, @api, @auth
- Steps:
  1. `POST /auth/register` with Alice's email
     → 409 `{"error":{"code":"EMAIL_TAKEN","message":"An account with this email already exists."}}`

### 3. API-AUTH-03 (P2) Register validation returns one message per invalid field (data-driven)
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: unique emails, no account is created
- Tags: @regression, @api, @auth, @validation
- Steps (each case → 400 `VALIDATION_ERROR` "Request validation failed.", with `details.fields`):
  1. `name: ""` → `fields.name` = "Full name is required."
  2. `email: "not-an-email"` → `fields.email` = "Enter a valid email address."
  3. `password: "abc1"` → `fields.password` = "Password must be at least 8 characters."
  4. `password: "Password"` → `fields.password` = "Password must contain at least one number."

### 4. API-AUTH-04 (P2) Login rejects a malformed request
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: none
- Tags: @regression, @api, @auth, @validation
- Steps:
  1. `POST /auth/login` `{"email":"bad"}`
     → 400 `VALIDATION_ERROR`; `fields.email` = "Enter a valid email address."; `fields.password` is present (probed text: "Invalid input: expected string, received undefined", see Risks)
  2. `POST /auth/login` with body `{oops` and a JSON content type
     → 400 `{"error":{"code":"INVALID_JSON","message":"The request body must be valid JSON."}}`

### 5. API-AUTH-05 (P3) Login works for the admin role and ignores email case
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: `users.admin` (to add), Alice
- Tags: @regression, @api, @auth
- Steps:
  1. Log in as `admin@shoplab.test` / `Admin123!`
     → 200, `user` = `{id: 3, name: "Admin User", role: "admin"}`
  2. Log in as `ALICE@shoplab.test` / `Password123!`
     → 200 (probed)

### 6. API-AUTH-06 (P1) Protected endpoints reject a missing or invalid token (data-driven)
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: none
- Tags: @smoke, @api, @auth, @permissions
- Steps (for `GET /cart`, `GET /orders`, `GET /orders/1`, `POST /cart/items`, `POST /products`):
  1. No `Authorization` header
     → 401 `UNAUTHORIZED` "Authentication required. Send the session cookie or an Authorization: Bearer <token> header."
  2. `Authorization: Bearer garbage`
     → 401 `UNAUTHORIZED` "Invalid or expired bearer token."

### 7. API-AUTH-07 (P3) An unknown API path returns a helpful 404
- Layer: API      File: tests/08-auth.api.spec.ts
- User/data: none
- Tags: @regression, @api
- Steps:
  1. `GET /api/v1/nope`
     → 404 `NOT_FOUND` "No API endpoint GET /api/v1/nope. See /api-docs."

### API: catalog (`tests/09-products.api.spec.ts`), read-only, can run in parallel

### 8. API-PROD-01 (P1) The product list returns the first page, sorted by name
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @smoke, @api, @catalog
- Steps:
  1. `GET /products`
     → 200, matches `ProductListSchema`, 12 products, `pagination` = `{page:1,pageSize:12,total:40,totalPages:4}`, first product "4K Monitor", list sorted by name

### 9. API-PROD-02 (P2) Filters narrow the list (data-driven)
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @catalog, @filters
- Steps:
  1. `?category=books` → total 8, every `category.slug` = `books`
  2. `?category=books&category=clothing` → total 16
  3. `?inStock=true` → total 35, every `stock > 0`
  4. `?q=MUG` → names exactly `["Ceramic Mug","Ceramic Mug Set"]` (case-insensitive)
  5. `?minPrice=20&maxPrice=30` → total 8, every `priceCents` between 2000 and 3000

### 10. API-PROD-03 (P2) Each sort order returns products in the right order (data-driven)
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @catalog
- Steps:
  1. `?category=books&sort=price-asc` → `priceCents` = `[999,1499,2299,2799,2999,3250,3999,4500]`
  2. `?sort=price-desc`, `name-desc`, `rating-desc` → the list is ordered by that field
  3. `?sort=price-asc&pageSize=1` → "Jump Rope" (899)
  4. `?sort=newest` → first "Wireless Headphones" (probed; ordering by `createdAt` is **to confirm**)

### 11. API-PROD-04 (P2) Pagination limits: the last page, a page past the end, pageSize 100
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @catalog, @boundary
- Steps:
  1. `?page=4` → 4 products
  2. `?page=99` → 200, `products: []`, `pagination.total` 40
  3. `?pageSize=100` → 40 products, `totalPages` 1

### 12. API-PROD-05 (P2) Invalid query parameters return 400 with field messages (data-driven)
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @validation, @boundary
- Steps (each → 400 `VALIDATION_ERROR`, all probed):
  1. `sort=bogus` → `fields.sort` "Must be one of: name-asc, name-desc, price-asc, price-desc, rating-desc, newest."
  2. `pageSize=101` → "Must be 100 or less."; `page=0` → "Must be 1 or more."
  3. `minPrice=-1` → "Must be 0 or more."; `minPrice=50&maxPrice=10` → `fields.minPrice` "minPrice must not be greater than maxPrice."
  4. `inStock=yes` → `fields.inStock` 'Must be "true" or "false".'

### 13. API-PROD-06 (P1) A single product returns its details; unknown and invalid ids are rejected
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @smoke, @api, @catalog
- Steps:
  1. `GET /products/8` → 200 `{product:{name:"4K Monitor", slug:"4k-monitor", priceCents:34900, description, createdAt, category.slug:"electronics"}}`
  2. `GET /products/9999` → 404 `NOT_FOUND` "Product 9999 not found."
  3. `GET /products/abc` and `/products/0` → 400, `fields.id` "Must be a positive whole number."

### 14. API-PROD-07 (P3) Categories list their product counts; an unknown category returns an empty list
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @catalog
- Steps:
  1. `GET /categories` → 5 categories (Books, Clothing, Electronics, Home & Kitchen, Sports & Outdoors), each `productCount` 8
  2. `GET /products?category=nope` → 200, `products: []`, `total: 0` (`totalPages: 1`, see Open questions)

### 15. API-PROD-08 (P2) Reviews list: a seeded product, a product without reviews, a missing product
- Layer: API      File: tests/09-products.api.spec.ts
- User/data: guest
- Tags: @regression, @api, @reviews
- Steps:
  1. `GET /products/1/reviews` → 2 reviews: Bob Brown 4★ and Alice Anderson 5★ (newest first is **to confirm**)
  2. `GET /products/8/reviews` → `{"reviews":[]}`
  3. `GET /products/9999/reviews` → 404 "Product 9999 not found."

### API: cart and orders (`tests/10-cart-orders.api.spec.ts`), each test uses its own `newCustomer`

### 16. API-CART-01 (P1) Adding a product creates a line; adding it again increases the quantity
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`; Classic T-Shirt (id 17, $19.99)
- Tags: @smoke, @api, @cart
- Steps:
  1. `POST /cart/items {productId:17, quantity:1}` → **201**
  2. Same request with `quantity:2` → **200**, the same line `id`, `quantity` 3
  3. `GET /cart` → `itemCount` 3, `subtotalCents` 5997, `lineTotalCents` 5997

### 17. API-CART-02 (P2) Adding to the cart enforces stock and valid products
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`; Smart Watch (id 4, out of stock); a temporary product with stock 2 (admin API setup, see API-ADM-02)
- Tags: @regression, @api, @cart, @validation
- Steps:
  1. Add id 4 → 409 `INSUFFICIENT_STOCK` "This product is out of stock."
  2. Add 2 of the temporary product, then 1 more → 409 "You already have all 2 in your cart." or "Only N more can be added (...)" (exact text **to confirm**)
  3. Add id 9999 → 404 "Product not found."
  4. `quantity: 0` → 400 "Quantity must be at least 1."

### 18. API-CART-03 (P2) Updating and removing cart lines
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`; Ceramic Mug (id 15)
- Tags: @regression, @api, @cart
- Steps:
  1. `PATCH /cart/items/{id} {quantity:4}` → 200, `quantity` 4
  2. `{quantity:0}` → 400 "Quantity must be at least 1."
  3. `{quantity: stock+1}` (read the stock first with `GET /products/15`) → 409 `INSUFFICIENT_STOCK` "Only N of Ceramic Mug in stock."
  4. `DELETE /cart/items/{id}` → 204; the cart is empty
  5. Delete the same line again → 404 "This item is no longer in your cart."

### 19. API-CART-04 (P2) A customer cannot change another customer's cart line
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: two `newCustomer`s, A and B
- Tags: @regression, @api, @cart, @permissions
- Steps:
  1. A adds Classic T-Shirt and gets its line id
  2. B sends `PATCH` and `DELETE` for that id → 404 "This item is no longer in your cart." (to confirm)
  3. A's `GET /cart` still shows the line unchanged

### 20. API-ORD-01 (P1) Placing an order with an approved card creates a paid order and empties the cart
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`; 2 × Classic T-Shirt; card `cards.approved`; address `{fullName, line1:"1 Main Street", city:"Springfield", country:"US", region:"IL", postalCode:"62701"}`
- Tags: @smoke, @api, @orders
- Steps:
  1. Read the Classic T-Shirt stock; add 2 to the cart
  2. `POST /orders` without `delivery`
     → 201, matches `OrderSchema`, `status` "paid", `number` /^SL-\d{6}$/, `deliveryMethod` "standard", `shippingCents` 499, `totalCents` 4497, `deliveryDate` = the earliest weekday at least 2 days ahead (`addBusinessDays`)
  3. `GET /cart` → empty; `GET /products/17` → stock is 2 lower
  4. `GET /orders` and `GET /orders/{id}` → both contain the order

### 21. API-ORD-02 (P2) Express delivery adds $14.99 shipping
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`; 1 × Ceramic Mug
- Tags: @regression, @api, @orders
- Steps:
  1. `POST /orders` with `delivery:{method:"express"}` → 201, `shippingCents` 1499, `totalCents` 2699

### 22. API-ORD-03 (P2) Ordering fails cleanly: empty cart, declined card, 3-D Secure card
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer`
- Tags: @regression, @api, @orders, @payment
- Steps:
  1. With an empty cart → 409 `{"code":"CART_EMPTY","message":"Your cart is empty."}`
  2. Add 1 item; pay with `4000 0000 0000 0002` → 400 `PAYMENT_DECLINED` (message "Your card was declined." is **to confirm**); the cart still has the item
  3. Pay with `4000 0027 6000 3184` → 400 `PAYMENT_DECLINED` "This card needs bank verification (3-D Secure), which only the website supports."

### 23. API-ORD-04 (P2) Invalid shipping, delivery date or card is rejected (data-driven)
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: `newCustomer` with 1 item in the cart
- Tags: @regression, @api, @orders, @validation
- Steps:
  1. `country:"CA", region:"IL"` → 400 `INVALID_SHIPPING` "Check your shipping address.", with `details` naming the region (to confirm)
  2. Missing `city` → 400 `INVALID_SHIPPING`, `fields["shippingAddress.city"]` "City is required." (key format to confirm)
  3. `delivery.date` = tomorrow, or the next Saturday (`nextWeekendDay`) → 400 `INVALID_DELIVERY` "Choose a valid delivery date."
  4. `card.expiry: "01/20"` → 400 with "This card has expired." (code to confirm)
  5. After each failure, the cart is unchanged and `GET /orders` is empty

### 24. API-ORD-05 (P1) An order is visible to its owner and to admins, and 404 to everyone else
- Layer: API      File: tests/10-cart-orders.api.spec.ts
- User/data: **read-only** on seeded orders: Alice (owns id 1), Bob, admin
- Tags: @smoke, @api, @orders, @permissions
- Steps:
  1. Alice `GET /orders/1` → 200, `number` "SL-000001", `status` "shipped"
  2. Bob `GET /orders/1` → 404 "Order 1 not found." (probed: not 403, so nothing leaks)
  3. Admin `GET /orders/1` → 200
  4. Admin `GET /orders` → `{"orders":[]}` (only the admin's own orders)

### API: admin products and reviews (`tests/11-admin-products.api.spec.ts`), run serially

### 25. API-ADM-01 (P2) Customers get 403 and guests get 401 on product write endpoints
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: `newCustomer`, guest
- Tags: @regression, @api, @permissions
- Steps:
  1. A customer sends `POST /products`, `PUT /products/1` and `DELETE /products/1` → 403 `FORBIDDEN` "Admin access required."
  2. A guest sends the same requests → 401 `UNAUTHORIZED`

### 26. API-ADM-02 (P2) An admin creates, reads and deletes a product
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: `users.admin`; name `QA Temp <timestamp>`, categoryId 4, priceCents 1500, stock 2
- Tags: @regression, @api, @admin
- Steps:
  1. `POST /products` without `slug`, `rating` or `imageUrl` → 201; `slug` is generated from the name; `rating` 3; `imageUrl` "/products/placeholder.svg"
  2. `GET /products/{id}` → 200, same data
  3. `DELETE /products/{id}` → 204; `GET` → 404
  4. Always delete the product in teardown (`finally` / fixture)

### 27. API-ADM-03 (P2) Product validation and conflicts (data-driven)
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: `users.admin`; nothing is created when a request fails
- Tags: @regression, @api, @admin, @validation
- Steps:
  1. `name: ""` → 400, `fields.name` "Name is required."
  2. `slug: "Bad Slug"` → 400 "Use lowercase letters, numbers, and dashes."
  3. `priceCents: 0` → 400; `stock: -1` → 400
  4. `categoryId: 999` → 400, `fields.categoryId` "Category not found."
  5. `slug: "yoga-mat"` → 409 `SLUG_TAKEN` 'Another product already uses the slug "yoga-mat".'

### 28. API-ADM-04 (P2) A product that appears in orders cannot be deleted
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: `users.admin`; Yoga Mat (id 33, in SL-000002). The request is refused, so no data changes.
- Tags: @regression, @api, @admin
- Steps:
  1. `DELETE /products/33` → 409 `PRODUCT_HAS_ORDERS` "This product appears in orders and cannot be deleted. Set its stock to 0 instead."
  2. `GET /products/33` → still 200

### 29. API-ADM-05 (P3) PUT replaces the whole product and resets omitted fields
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: admin; temporary product with `rating: 5`
- Tags: @regression, @api, @admin
- Steps:
  1. `PUT` with the required fields only → 200; `rating` is back to 3 and `imageUrl` is the placeholder
  2. `PUT /products/9999` → 404

### 30. API-REV-01 (P2) A customer can review a product once; the review is validated
- Layer: API      File: tests/11-admin-products.api.spec.ts
- User/data: `newCustomer`; a temporary product (admin setup, deleted afterwards with its reviews) so the seeded review counts stay the same
- Tags: @regression, @api, @reviews
- Steps:
  1. `POST /products/{id}/reviews {rating:4, comment:"Solid"}` → 201, `user.name` = the customer's name
  2. Post again → 409 `ALREADY_REVIEWED` "You have already reviewed this product."
  3. `rating: 6` → 400 "Must be 1 to 5."; `comment: "  "` → 400 "Comment is required."
  4. As a guest → 401; for product 9999 → 404

### UI: registration and session (`tests/12-register-session.spec.ts`)

### 31. UI-REG-01 (P1) A new customer registers and lands on the account page
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: `registerPage.registerNewCustomer('New Customer')`
- Tags: @smoke, @auth
- Steps:
  1. Fill in and submit the form at `/register`
     → `/account` shows "Welcome back, New Customer!"; the header shows Account and "Log out"; the cart link is "Cart, 0 items"

### 32. UI-REG-02 (P2) Register validation marks each invalid field (data-driven)
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: unique emails, no account is created
- Tags: @regression, @auth, @validation
- Steps (after Create account, each field has `aria-invalid="true"` and its accessible description contains):
  1. Empty name → "Full name is required."
  2. `bad@` → "Enter a valid email address."
  3. `abc1` → "Password must be at least 8 characters."; `Password` → "Password must contain at least one number."
  4. Confirm password differs → "Passwords do not match."
  5. URL stays `/register`

### 33. UI-REG-03 (P2) Registering with an existing email shows an error
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: Alice's email (nothing is created)
- Tags: @regression, @auth
- Steps:
  1. Register with `alice@shoplab.test`
     → "An account with this email already exists." is shown (on the email field or the form alert, **to confirm**); the URL stays `/register`

### 34. UI-AUTH-01 (P1) A guest sent to log in returns to the page they asked for
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: Alice (read-only)
- Tags: @smoke, @auth
- Steps:
  1. Go to `/account/orders` → URL `/login?next=%2Faccount%2Forders`
  2. Log in → `/account/orders` with the "Your orders, newest first" table showing SL-000002 and SL-000001

### 35. UI-AUTH-02 (P2) Logging out ends the session
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: a new customer (logging out does not change data, but avoid sharing a session with parallel tests)
- Tags: @regression, @auth
- Steps:
  1. Click "Log out" → the header shows "Log in"
  2. Go to `/account` → redirected to `/login?next=%2Faccount`

### 36. UI-AUTH-03 (P3) A logged-in user who opens /login is sent to /account; an empty login form is refused
- Layer: UI      File: tests/12-register-session.spec.ts
- User/data: Alice; guest
- Tags: @regression, @auth
- Steps:
  1. While logged in, `goto('/login')` → URL `/account` (probed 307)
  2. As a guest, submit an empty form → the form alert shows "Enter your email and password." (to confirm, may be native `required` validation)

### UI: catalog (`tests/13-catalog.spec.ts`), read-only, guest

### 37. UI-CAT-01 (P2) Sorting by price, lowest first, updates the URL and the grid
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @catalog
- Steps:
  1. `/products`, then `sort-select` → "price-asc"
     → URL contains `sort=price-asc`; the first card is "Jump Rope"

### 38. UI-CAT-02 (P2) Category, price and stock filters combine; Clear filters resets them
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @catalog, @filters
- Steps:
  1. Check "Books" → `category=books`, "Showing 1–8 of 8 products"
  2. Turn on the "In stock only" switch → Web Accessibility Handbook is gone (7 products, to confirm)
  3. `fill('20')` / `fill('30')` on Minimum/Maximum price → the URL updates after the 300 ms debounce; every card's price is in the range
  4. Clear filters → "Showing 1–12 of 40 products"

### 39. UI-CAT-03 (P2) Pagination and bookmarked URLs restore their state
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @catalog
- Steps:
  1. Pagination "Page 2" → `page=2`, "Showing 13–24 of 40 products"
  2. `goto('/products?category=books&sort=price-asc')` → the Books checkbox is checked, sort is price-asc, first card "Pocket Dictionary" ($9.99)

### 40. UI-CAT-04 (P2) Quick view opens a dialog with product data loaded from the API
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @catalog, @hover
- Steps:
  1. Wait for `html[data-hydrated="true"]`; hover the "Yoga Mat" card; click "Quick view"
     → `dialog` "Quick view: Yoga Mat" shows the price $29.99 (wait for the content, not just the dialog)
  2. Escape / Close → the dialog is hidden

### 41. UI-CAT-05 (P2) Header autocomplete: keyboard navigation and no-match state
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @search, @dynamic
- Steps:
  1. Type "mug" → listbox "Product suggestions" with 2 options matching /^Ceramic Mug/
  2. ArrowDown → the first option is `selected`; Enter → `/products/ceramic-mug`
  3. Type "mu", then Escape → the listbox is hidden
  4. Type "zzzz" → `search` → `status` shows the no-match text (to confirm)

### 42. UI-CAT-06 (P2) A search with no results shows an empty state
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @search
- Steps:
  1. `/search?q=zzzz` → `search-summary` "0 results for “zzzz”", "No products match your search.", "Browse all products" link (probed)

### 43. UI-CAT-07 (P2) Out-of-stock products cannot be added
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @catalog
- Steps:
  1. `/products/smart-watch` → "Out of stock", "Live stock: 0 units available", the "Add to cart" button is **disabled** (probed)
  2. `/products?inStock=false`: the Smart Watch card shows "Out of stock"

### 44. UI-CAT-08 (P3) Infinite scroll loads 12 at a time up to 40, then shows "End of list"
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @dynamic
- Steps:
  1. `/products/all` → 12 articles in `infinite-grid`
  2. `mouse.wheel(0,10000)` repeatedly; wait for "Loading more…" to go → 24, 36, 40; "End of list" is visible

### 45. UI-CAT-09 (P3) Live stock refreshes and an unknown slug shows 404
- Layer: UI      File: tests/13-catalog.spec.ts
- User/data: guest
- Tags: @regression, @dynamic
- Steps:
  1. `/products/yoga-mat` → `expect.poll` on the "Updated at …" text changing within about 6 s
  2. `/products/does-not-exist` → response 404, the page "Page not found"

### UI: cart (`tests/14-cart.spec.ts`), new customer, API setup + UI check

### 46. UI-CART-01 (P1) The cart page shows lines, totals and the header count from an API-filled cart
- Layer: API setup + UI check      File: tests/14-cart.spec.ts
- User/data: `newCustomer` (API) whose token or cookie is injected into the browser context; cart: 2 × Yoga Mat (33), 1 × Ceramic Mug (15)
- Tags: @smoke, @cart
- Steps:
  1. `/cart` → articles "Yoga Mat" and "Ceramic Mug"; `line-total` $59.98 and $12.00; `cart-subtotal` $71.98; header "Cart, 3 items"

### 47. UI-CART-02 (P2) The quantity steppers update line totals and the subtotal
- Layer: API setup + UI check      File: tests/14-cart.spec.ts
- User/data: `newCustomer`; 1 × Ceramic Mug
- Tags: @regression, @cart
- Steps:
  1. "Increase quantity" ×2 → `item-quantity` 3, line $36.00, header "Cart, 3 items"
  2. "Decrease quantity" → 2; at 1 the Decrease button is disabled (to confirm)

### 48. UI-CART-03 (P2) Removing an item asks for confirmation; removing the last one shows the empty state
- Layer: API setup + UI check      File: tests/14-cart.spec.ts
- User/data: `newCustomer`; 1 × Yoga Mat
- Tags: @regression, @cart
- Steps:
  1. Remove → dialog "Remove item?" → Cancel → the line is still there
  2. Remove → dialog → `dialog.getByRole('button',{name:'Remove'})` → "Your cart is empty." (`empty-cart`), header "Cart, 0 items"

### 49. UI-CART-04 (P2) Adding from the product page shows a toast and updates the count
- Layer: UI      File: tests/14-cart.spec.ts
- User/data: new customer
- Tags: @regression, @cart, @dynamic
- Steps:
  1. `/products/yoga-mat`, quantity 2, Add to cart
     → `toast` "Added to cart" with "2 × Yoga Mat"; header "Cart, 2 items"; the toast is hidden after about 3 s

### 50. UI-CART-05 (P2) A guest who adds to the cart is asked to log in
- Layer: UI      File: tests/14-cart.spec.ts
- User/data: guest
- Tags: @regression, @cart, @permissions
- Steps:
  1. `/products` → the Yoga Mat card → Add to cart
     → `card.getByRole('alert')` (or a toast, **to confirm**) shows "Please log in to add items to your cart."; header "Cart, 0 items"

### 51. UI-CART-06 (P3) A product card refuses to add more than the stock
- Layer: API setup + UI check      File: tests/14-cart.spec.ts
- User/data: `newCustomer`; temporary product with stock 2 (admin API), already 2 in the cart
- Tags: @regression, @cart, @boundary
- Steps:
  1. Add to cart on its card → `card.getByRole('alert')` "You already have all 2 in your cart."

### UI: checkout (`tests/15-checkout.spec.ts`), new customer

### 52. UI-CHK-01 (P1) A customer places an order end to end and sees the confirmation
- Layer: API setup + UI check      File: tests/15-checkout.spec.ts
- User/data: `newCustomer`; cart: 1 × Classic T-Shirt (API); address US/Illinois; Standard, 3 business days; `cards.approved`
- Tags: @smoke, @checkout
- Steps:
  1. `checkoutPage.fillShipping(...)`, `chooseDelivery('Standard',3)`, `pay(cards.approved)` → `payment-approved` visible
  2. Next → step "Review your order"; the `order-summary` table lists Classic T-Shirt; `order-total` $24.98
  3. Place order → `/orders/<id>`; status "Thank you…"; `order-number` "Order SL-……"; total $24.98
  4. Header "Cart, 0 items"

### 53. UI-CHK-02 (P2) The shipping step blocks Next until required fields are filled
- Layer: API setup + UI check      File: tests/15-checkout.spec.ts
- User/data: `newCustomer` with 1 item
- Tags: @regression, @checkout, @validation
- Steps:
  1. Next with an empty form → "Full name is required.", "Address is required.", "City is required.", "Choose a state or region."; still "Shipping address"
  2. Fill in the fields → Next → "Delivery options"; Back → the fields still hold their values

### 54. UI-CHK-03 (P2) The region list follows the selected country
- Layer: API setup + UI check      File: tests/15-checkout.spec.ts
- User/data: `newCustomer` with 1 item
- Tags: @regression, @checkout, @complex-ui
- Steps:
  1. Country "Canada" → the region listbox offers "Ontario" and not "Illinois"
  2. Choose Ontario, then switch the country to "United States" → the region resets to "Select a state or region" (to confirm)

### 55. UI-CHK-04 (P2) Express delivery changes the total; weekends and too-early dates are disabled
- Layer: API setup + UI check      File: tests/15-checkout.spec.ts
- User/data: `newCustomer`; 1 × Classic T-Shirt
- Tags: @regression, @checkout, @complex-ui
- Steps:
  1. Open the calendar → `nextWeekendDay()` and tomorrow are `disabled`; `addBusinessDays(2)` is enabled
  2. Choose Express, pay, Review → `order-total` $34.98

### 56. UI-CHK-05 (P2) The 3-D Secure card is verified in a nested frame; a wrong code is refused
- Layer: API setup + UI check      File: tests/15-checkout.spec.ts
- User/data: `newCustomer`; card `4000 0027 6000 3184` (add `cards.threeDSecure`)
- Tags: @regression, @checkout, @frames
- Steps:
  1. Pay → the "Bank verification" iframe appears inside the payment iframe
  2. Code `000000` → "Incorrect code. Try again."
  3. Code `123456` → "Verify" → the payment frame and `payment-approved` show it as approved

### 57. UI-CHK-06 (P3) An expired card is refused; checkout with an empty cart goes to /cart
- Layer: UI      File: tests/15-checkout.spec.ts
- User/data: new customer
- Tags: @regression, @checkout
- Steps:
  1. Empty cart: `goto('/checkout')` → URL `/cart`, "Your cart is empty." (from the source: `redirect("/cart")`)
  2. With an item: pay with expiry `01/20` → the frame alert shows "This card has expired."

### UI: orders and account (`tests/16-account-orders.spec.ts`)

### 58. UI-ORD-01 (P1) An order created through the API appears in the order history as paid
- Layer: API setup + UI check      File: tests/16-account-orders.spec.ts
- User/data: `newCustomer`; API cart and order (API-ORD-01 flow)
- Tags: @smoke, @orders
- Steps:
  1. `/account/orders` → the `order-history` row for the new SL number has `[data-order-status="paid"]` and the right total
  2. Click the number → `/orders/<id>`, `order-number` matches

### 59. UI-ORD-02 (P2) Cancelling a paid order needs confirmation
- Layer: API setup + UI check      File: tests/16-account-orders.spec.ts
- User/data: `newCustomer` with an API order
- Tags: @regression, @orders, @dialogs
- Steps:
  1. `page.once('dialog', d => d.dismiss())` → "Cancel order SL-…" → the status stays paid
  2. `page.once('dialog', d => d.accept())` → "Your order has been cancelled."; badge `cancelled`; the Cancel button is gone
  3. API: `GET /products/{id}` stock is restored (from the source)

### 60. UI-ORD-03 (P2) A shipped order cannot be cancelled (read-only check on Alice)
- Layer: UI      File: tests/16-account-orders.spec.ts
- User/data: Alice (read-only, no clicks)
- Tags: @regression, @orders
- Steps:
  1. `/account/orders` → SL-000001 row `shipped` with no "Cancel order SL-000001" button; SL-000002 row `paid` **with** the button (do not click it)

### 61. UI-ORD-04 (P2) The invoice downloads as a CSV
- Layer: API setup + UI check      File: tests/16-account-orders.spec.ts
- User/data: `newCustomer` with an API order
- Tags: @regression, @orders, @download
- Steps:
  1. `/orders/<id>` → `waitForEvent('download')` + "Download invoice (CSV)"
     → `suggestedFilename()` contains the order number (to confirm); the content includes the item name and total

### 62. UI-ORD-05 (P2) A customer cannot open another customer's order
- Layer: UI      File: tests/16-account-orders.spec.ts
- User/data: Bob (read-only)
- Tags: @regression, @orders, @permissions
- Steps:
  1. As Bob, `goto('/orders/1')` → response 404, "Page not found" (probed 404)

### UI: wishlist and reviews (`tests/17-wishlist-reviews.spec.ts`)

### 63. UI-WISH-01 (P2) Adding to and removing from the wishlist
- Layer: UI      File: tests/17-wishlist-reviews.spec.ts
- User/data: new customer
- Tags: @regression, @wishlist
- Steps:
  1. `/products/yoga-mat` → "♡ Add to wishlist" → the link "♥ In your wishlist"
  2. `/account/wishlist` → a list item "Yoga Mat"
  3. "Remove Yoga Mat from wishlist" → "Removed from your wishlist."; "Your wishlist is empty."

### 64. UI-WISH-02 (P3) Reordering the wishlist is saved
- Layer: UI      File: tests/17-wishlist-reviews.spec.ts
- User/data: new customer with 3 wishlisted products (no API for wishlist, so it is set up through the UI)
- Tags: @regression, @wishlist, @complex-ui
- Steps:
  1. `dragTo` the 3rd item onto the 1st → "Wishlist order saved."
  2. Reload → the new order is kept
  3. "Move <name> up" does the same with the keyboard

### 65. UI-WISH-03 (P3) Sharing the wishlist answers a prompt and then an alert
- Layer: UI      File: tests/17-wishlist-reviews.spec.ts
- User/data: new customer with 1 item
- Tags: @regression, @wishlist, @dialogs
- Steps:
  1. One `page.on('dialog')` handler accepts the `prompt` (with text), then the `alert`; it records both messages (texts **to confirm**)

### 66. UI-REV-01 (P2) A customer writes a review with stars and photos
- Layer: API setup + UI check      File: tests/17-wishlist-reviews.spec.ts
- User/data: new customer; temporary product (admin API, deleted after the test)
- Tags: @regression, @reviews, @shadow-dom, @upload
- Steps:
  1. Submit without a rating → "Choose a rating from 1 to 5 stars."
  2. Choose "4 stars" (shadow DOM), comment, 2 images via `review-photos` → "Thanks! Your review has been posted."; "Review by <name>" with an "Attached photos" list of 2
  3. The review form is gone (one review per product)

### 67. UI-REV-02 (P3) Review photos are validated
- Layer: UI      File: tests/17-wishlist-reviews.spec.ts
- User/data: new customer; generated buffers: a 3 MB image, a `.txt`
- Tags: @regression, @reviews, @upload
- Steps:
  1. 3 MB → "Each photo must be 2 MB or smaller."; text file → "Photos must be image files."; 4 files → refused (max 3, message to confirm)

### UI: access control and admin (`tests/18-access-admin.spec.ts`)

### 68. UI-ACL-01 (P1) Guests are redirected to log in from every protected page (data-driven)
- Layer: UI      File: tests/18-access-admin.spec.ts
- User/data: guest
- Tags: @smoke, @permissions
- Steps (for `/account`, `/account/orders`, `/account/wishlist`, `/cart`, `/checkout`, `/orders/1`, `/admin`, `/admin/orders`, `/admin/products`):
  1. `goto(path)` → URL `/login?next=<encoded path>` (probed)

### 69. UI-ACL-02 (P2) Customers get "Access denied" in the admin area
- Layer: UI      File: tests/18-access-admin.spec.ts
- User/data: Alice (read-only)
- Tags: @regression, @permissions
- Steps:
  1. `/admin`, `/admin/orders`, `/admin/products` → response 403; heading level 1 "Access denied"

### 70. UI-ADM-01 (P2) The admin products table filters, selects exactly and sorts
- Layer: UI      File: tests/18-access-admin.spec.ts
- User/data: admin (read-only; no bulk action is clicked)
- Tags: @regression, @admin, @locators
- Steps:
  1. Filter "Ceramic Mug" → `admin-row-count` "Showing 2 of 40" (to confirm)
  2. Check "Select Ceramic Mug" with `exact:true` → "1 selected"
  3. The Price column sort button → `aria-sort` "ascending", then "descending"

### 71. UI-ADM-02 (P2) The admin exports products as CSV
- Layer: UI      File: tests/18-access-admin.spec.ts
- User/data: admin
- Tags: @regression, @admin, @download
- Steps:
  1. "Export CSV" + `waitForEvent('download')` → `.csv`, a header row plus 40 rows

### 72. UI-ADM-03 (P3) Dragging an order from Paid to Shipped updates the board
- Layer: UI      File: tests/18-access-admin.spec.ts
- User/data: admin; **changes seeded orders**, so it needs `TEST_HOOKS_ENABLED=true` plus `POST /api/test/reset` in teardown, and runs serially; `test.skip` when `/api/test/health` is 404
- Tags: @regression, @admin, @complex-ui
- Steps:
  1. "Paid (3)", "Shipped (1)"; drag "Order SL-000003" to Shipped → `board-status` "SL-000003 is now shipped."; "Paid (2)", "Shipped (2)"
  2. Reload → the change is kept

### UI: error handling and chaos (`tests/19-error-handling.spec.ts`)

### 73. UI-ERR-01 (P2) The products page shows an error and recovers with Try again
- Layer: UI      File: tests/19-error-handling.spec.ts
- User/data: guest; cookie `shoplab_flaky=100`
- Tags: @regression, @chaos, @error-handling
- Steps:
  1. `/products` → `alert` "Could not load products", "Try again"
  2. `context.clearCookies()` → Try again → 12 cards, "Showing 1–12 of 40 products"

### 74. UI-ERR-02 (P2) The same error path, made deterministic with `page.route`
- Layer: UI      File: tests/19-error-handling.spec.ts
- User/data: guest
- Tags: @regression, @network, @error-handling
- Steps:
  1. `page.route('**/api/v1/products*')` fulfils 500 once, then continues → the alert, Try again, the grid loads

### 75. UI-ERR-03 (P3) The chaos banner and the /chaos page show the settings in effect
- Layer: UI      File: tests/19-error-handling.spec.ts
- User/data: guest
- Tags: @regression, @chaos
- Steps:
  1. `/chaos`: "Delay (ms)" 1500, Save → `effective-delay` 1500 ms; `chaos-banner` matches /^Chaos mode: delay 1500 ms/
  2. "Clear chaos settings" → no banner

### 76. UI-ERR-04 (P3) The cookie overlay blocks clicks until it is answered
- Layer: UI      File: tests/19-error-handling.spec.ts
- User/data: guest; cookie `shoplab_cookie_overlay=on`
- Tags: @regression, @chaos, @overlay
- Steps:
  1. Clicking a product link with `timeout: 2000` fails with "intercepts pointer events" (`expect(...).rejects`)
  2. "Accept all" → the dialog is detached; the click works

### 77. API-ERR-01 (P3) Flaky mode returns 500 CHAOS_FLAKY, and the retry helper retries only 5xx
- Layer: API      File: tests/19-error-handling.api.spec.ts
- User/data: guest; `extraHTTPHeaders: { cookie: 'shoplab_flaky=100' }`
- Tags: @regression, @chaos, @api
- Steps:
  1. `GET /products` → 500 `{"error":{"code":"CHAOS_FLAKY","message":"Simulated server error (flaky mode).","details":{"flakyPercent":100}}}`
  2. The retry helper on a 404 (`/products/9999`) makes 1 attempt; on flaky=100 it stops after `maxAttempts` and attaches each attempt

---

## Case count by priority

| Priority | Tag | Count | IDs |
| --- | --- | --- | --- |
| P1 | @smoke | **13** | API-AUTH-01, API-AUTH-06, API-PROD-01, API-PROD-06, API-CART-01, API-ORD-01, API-ORD-05, UI-REG-01, UI-AUTH-01, UI-CART-01, UI-CHK-01, UI-ORD-01, UI-ACL-01 |
| P2 | @regression | **48** | everything else |
| P3 | @regression | **16** | API-AUTH-05, API-AUTH-07, API-PROD-07, API-ADM-05, UI-AUTH-03, UI-CAT-08, UI-CAT-09, UI-CART-06, UI-CHK-06, UI-WISH-02, UI-WISH-03, UI-REV-02, UI-ADM-03, UI-ERR-03, UI-ERR-04, API-ERR-01 |
| **Total** | | **77** | 31 API-only, 46 UI or API setup + UI check |

---

## 4. Objects to reuse

- **Page objects:** `LoginPage` (`login`, `expectLoginError`), `RegisterPage` (`fillForm`, `registerNewCustomer`),
  `AccountPage`, `ProductsPage` (`productCard`, `resultsSummary`, `expectProductCount`), `ProductDetailPage` (`addToCart`,
  `quantityInput`), `SearchResultsPage`, `CheckoutPage` (`fillShipping`, `chooseDelivery`, `pay`, `expectOnStep`,
  `expectPaymentApproved`), `HomePage`, `SizeGuidePage`.
- **Components:** `Header` (`expectCartCount`, `search`, `openCategory`), `ProductCard`, `CustomSelect`, `DatePicker`
  (`day()` for disabled checks), `PaymentFrame` (`pay`, `expectDeclined`, `expectApproved`).
- **API:** `BaseApi.expectJson/expectStatus`, `AuthApi.login/expectLoggedIn/expectInvalidCredentials`.
- **Fixtures:** `authApi` (base), every page fixture in `pages.fixture.ts`.
- **Data/utils:** `users.alice/bob`, `cards.approved/declined`, `uniqueEmail()`, `addBusinessDays`, `nextWeekendDay`, `formatLongDate`.

## 5. Objects to add or extend

**Config / infrastructure**
- `playwright.config.ts`: an `api` project (`testMatch: /.*\.api\.spec\.ts/`, no browser, `baseURL: BASE_URL + '/api/v1/'`), and
  `testIgnore` for `*.api.spec.ts` in the browser projects. Today `07-login-api.spec.ts` runs 5 times, once per browser project.
- `tests/setup/auth.setup.ts` + a `setup` project: log in Alice / Bob / admin through the API and save `storageState`
  (`.auth/alice.json`, …). The cookie is `shoplab_session` = the bearer token (probed: the token is accepted as the cookie).
  Specs 04/05/06 currently log in through the UI in `beforeEach`.
- Fix `AuthApi.login`: use the relative `auth/login` with a valid absolute `baseURL` in the `authApi` fixture (today the
  URL is hard-coded and `baseURL: '/api/v1/'` is invalid).

**API objects (`src/api/`)**
- `schemas.ts`: move `UserSchema` and `AuthResponseSchema` here; add `ErrorSchema` (`{error:{code,message,details?}}`), `ProductSchema`,
  `ProductListSchema`, `CategoryListSchema`, `CartSchema`, `CartItemSchema`, `OrderSchema` (status enum
  pending|paid|shipped|cancelled, `number` regex `^SL-\d{6}$`), `ReviewSchema`; all based on the OpenAPI document.
- `BaseApi.expectError(response, status, code, message?)` and `expectFieldError(response, field, message)`.
- `AuthApi.register(user)`, `expectRegistered()`, `expectEmailTaken()`.
- `ProductsApi`: `list(query)`, `get(id)`, `create/replace/delete` (with token), `reviews(id)`, `addReview(id, input)`.
- `CategoriesApi.list()`.
- `CartApi`: `get()`, `addItem(productId, qty)`, `updateItem(id, qty)`, `removeItem(id)`, `expectCart({itemCount, subtotalCents})`.
- `OrdersApi`: `list()`, `get(id)`, `place({shippingAddress, delivery?, card})`, `expectPaid(order)`.
- A token-aware request context factory (`Authorization: Bearer`), plus an optional `cookie` header for chaos.
- `retryOn5xx(fn, {maxAttempts})` helper that attaches each attempt with `test.info().attach()`.

**Fixtures (`src/fixtures/base.fixture.ts`)**
- `newCustomer`: registers through `POST /auth/register` (works without test hooks) and returns `{email,password,name,token,api:{cart,orders}}`.
- `loggedInPage` / `customerContext`: injects `shoplab_session=<token>` for `localhost` into the browser context.
- `adminApi` (from `users.admin`), `tempProduct({stock, priceCents})`: created by the admin, deleted in teardown.
- `testHooks` (optional): `health()`, `reset()`, `loginAs(email)`; specs call `test.skip(!hooks)` when health is 404.

**Data (`src/utils/users.ts`, `src/data/`)**
- `users.admin = { email:'admin@shoplab.test', password:'Admin123!', name:'Admin User' }`.
- `cards.threeDSecure = { number:'4000 0027 6000 3184', expiry:'12/30', cvc:'123' }`, `cards.expired` (`01/20`), `threeDSecureCode = '123456'`.
- `addresses.ts`: `usIllinois`, `caOntario` (API shape `line1/region code` vs UI shape `address/region label`).
- `products.ts`: ids and slugs used above (Classic T-Shirt 17, Ceramic Mug 15, Yoga Mat 33, Smart Watch 4, 4K Monitor 8).
- Generated upload buffers for the image size tests (`{name, mimeType, buffer}`).

**Page objects / components (locators from LOCATORS.md)**
- `CartPage` (`/cart`): `line(name)` = `getByRole('article',{name})`; `quantity(name)` = `getByRole('group',{name:'Quantity of <name>'})`;
  `increase/decrease` = 'Increase quantity'/'Decrease quantity'; `lineTotal` `line-total`; `subtotal` `cart-subtotal`;
  `removeDialog` = `getByRole('dialog',{name:'Remove item?'})`; `emptyState` `empty-cart`; `checkoutLink` 'Proceed to checkout'.
  `expectLine`, `expectSubtotal`, `expectEmpty`.
- `CheckoutPage` extend: `backButton`, `placeOrderButton` ('Place order'), `orderSummary` (`order-summary`), `orderTotal`
  (`order-total`), `fieldError(label)`, `placeOrder()`, `expectFieldError`, `expectReviewTotal`, `expectDateDisabled(date)`.
- `PaymentFrame` extend: `bankFrame` = `frame.frameLocator('iframe[title="Bank verification"]')`, `verificationCode`, `verify()`, `expectVerificationError()`.
- `OrderPage` (`/orders/[id]`): `orderNumber` (`order-number`), `thankYou` (`getByRole('status').filter({hasText:'Thank you'})`), `total`, `invoiceLink`, `downloadInvoice()`.
- `OrderHistoryPage` (`/account/orders`): `table` (`order-history`), `row(number)`, `status(number)` (`[data-order-status]`), `cancelButton(number)`, `cancel(number, accept)`.
- `WishlistPage` (`/account/wishlist`): `list`, `item(name)`, `moveUp/Down`, `remove(name)`, `share()`, `status` (`wishlist-status`), `empty` (`empty-wishlist`).
- `ProductDetailPage` extend: `wishlistButton` / `inWishlistLink`, `liveStock` (`live-stock`), `updatedAt`, `reviewForm`, `rating(n)` (shadow-DOM group 'Your rating'), `reviewPhotos` (`review-photos`), `review(name)`, `writeReview()`.
- `ProductsPage` extend: `sortSelect` (`sort-select`), `categoryCheckbox(name)`, `minPrice/maxPrice`, `inStockSwitch`, `clearFilters`, `pageLink(n)`, `loadError` + `tryAgain`, `skeleton`; `expectSummary(text)`. (`expectFilteredBy` currently builds a relative URL with no leading slash, so check it.)
- `ProductCard` extend: `quickViewButton`, `outOfStockBadge`, `error` (`root.getByRole('alert')`); `QuickViewDialog` component.
- `AllProductsPage` (`/products/all`): `grid` (`infinite-grid`), `loadingMore`, `endOfList`, `scrollToEnd()`.
- `Header` extend: `suggestions` (`search-suggestions`), `option(name)`, `searchStatus`, `logoutButton` (`logout-button`), `loginLink`, `accountLink`, `chaosBanner`, `toast` (`toast`).
- `ChaosPage` (`/chaos`), `CookieOverlay` component, `AdminProductsPage`, `AdminOrdersBoardPage`, `ErrorPage` ('Access denied', 'Page not found').

## 6. Risks and flakiness

1. **Test hooks are off locally** (`/api/test/health` → 404), while CI turns them on. Plan isolation that works without hooks
   (`/auth/register` for users, an admin-created temporary product), and only use `reset`/`login-as` behind a `test.skip` guard.
2. **Shared seed data has already drifted:** Bob's cart holds 4 unseeded items. Never assert on Bob's or Alice's cart, and
   only read their orders. Running `npm run db:seed` (not blocked) before a full run restores the data.
3. **Count assertions vs admin writes:** existing tests assert "40 products" and "12 Add to cart buttons". API-ADM-02/05,
   API-REV-01 and the temp-product fixtures briefly make it 41, so run `11-admin-products` and the temp-product cases serially
   in their own project, or have count tests read the total from `GET /products` instead of hard-coding it.
4. **Stock drains:** every API/UI order lowers seeded stock (Classic T-Shirt 100, Ceramic Mug 60) and nothing resets it without
   hooks. Use high-stock products, read stock before asserting, and cancel orders in teardown where possible.
5. **Dates:** the delivery date depends on today. Run the UI and server in the same timezone; around midnight the earliest
   allowed day can differ between client and server (`page.clock` only changes the browser).
6. **Timing:** New arrivals (random 1–3 s), live stock (5 s), toasts (3 s), autocomplete debounce (300 ms), price slider
   debounce (300 ms) and hydration (`html[data-hydrated]`, also inside iframes). Use web-first assertions and `expect.poll`, never sleeps.
7. **Chaos cookies leak** between tests if contexts are reused. Set them per context and clear them in tests 73–77. Env chaos
   (`CHAOS_*`) may be on locally even though it is off now.
8. **`npm run dev` reload loop** (README "Troubleshooting"): prefer `npm run build && npm start` for full runs.
9. **The five browser projects** multiply run time, and dialogs/prompts differ: `prompt()` default handling differs in Firefox,
   and clipboard access only works in Chromium.

**Possible app bugs and doc mismatches (worth raising):**
- `POST /auth/login` without `password` returns the raw zod text "Invalid input: expected string, received undefined",
  while every other field has a friendly message ("Password is required." is defined but unused here).
- `GET /products?category=nope` returns `total: 0` with `totalPages: 1` (expected 0?).
- `GET /orders/{id}` for another user's order returns 404, while COURSE-MAP lists 403 among the API status codes. This is probably
  intentional (no leaking), but the docs could say so.

**Issues found in the existing suite (outside the plan's scope, but they will affect it):**
- `tests/03-timeouts.spec.ts` uses `productsPage.productCard` as a locator, but it is a method. That fixture cannot work; use `productCards`.
- `RegisterPage.submitButton` name is `'Create account '` (trailing space). `passwordInput` uses `getByLabel('Password')` without
  `exact` and relies on `.first()`; use `{ exact: true }` as LOCATORS.md says.
- `AuthApi` imports unused `exec`/`error`; both steps in 07 are named "Wrong password" (the second is "Unknown email").
- `uniqueEmail()`'s comment refers to a `UserBuilder` / `newUser` fixture that does not exist.
- `users.ts` has no admin; there is no `auth.setup.ts` and no `api` project, although the course conventions describe them.

## 7. Open questions

1. Can `TEST_HOOKS_ENABLED=true` be on locally, as in CI? It would allow `reset` between admin board tests and faster `login-as` setup.
2. Should API specs move to `*.api.spec.ts` with a dedicated `api` project now? Doing so means renaming `07-login-api.spec.ts`.
3. Are admin-mutating cases (order board drag, bulk "Mark out of stock", "Delete selected") in scope without hooks? The plan
   keeps only UI-ADM-03, behind a skip guard.
4. Should count-based existing tests (40 products, 12 buttons) be hardened before temp products are introduced?
