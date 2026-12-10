// Registration and login through the REST API (POST /auth/register, POST /auth/login)
// and what a token can do. Plan: test-plans/registration-and-login.md, cases 1–9.
// Runs once, in the 'api' project (no browser).
import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from '../src/fixtures/base.fixture';
import { authMessages, invalidRegistrations, VALID_PASSWORD } from '../src/data/auth';
import { uniqueEmail } from '../src/utils/unique';
import { users } from '../src/utils/users';

test.describe('POST /auth/register', () => {
    // Steps (no user yet):
    //  1. POST /auth/register {name, email, password}
    //     → 201, strict AuthResponse, role "customer", expiresIn 604800
    //  2. GET /cart with the token as a bearer token
    //     → 200, an empty cart
    //  3. POST /auth/login with the same email and password
    //     → 200, the same user id
    test('1. registering returns 201 and a token that works', { tag: ['@auth', '@smoke', '@api'] }, async ({ authApi, cartApi }) => {
        await epic('Authentication');
        await feature('Registration API');
        await story('A new customer registers and gets a working token');
        await severity(Severity.BLOCKER);
        await description('Verifies POST /auth/register returns 201 with a strict auth response, the token opens the cart, and the new user can log in.');

        const user = { name: 'API Customer', email: uniqueEmail('api'), password: VALID_PASSWORD };

        const registered = await test.step('Register: 201 with a customer and a 7-day token', async () => {
            return authApi.expectRegistered(await authApi.register(user), user);
        });

        await test.step('The token opens the (empty) cart', async () => {
            await cartApi.expectEmpty(await cartApi.get(registered.token));
        });

        await test.step('The new user logs in: same id', async () => {
            await authApi.expectLoggedInAs(await authApi.login(user), { id: registered.user.id });
        });
    });

    // Steps (no user yet):
    //  1. Register with "  <UPPER-CASE EMAIL>  "
    //     → 201, user.email is trimmed and lowercased
    //  2. Log in with the lowercase email, then with the upper-case one
    //     → 200 both times
    test('2. register stores the email trimmed and lowercased', { tag: ['@auth', '@regression', '@api'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Registration API');
        await story('Emails are normalised');
        await severity(Severity.NORMAL);
        await description('Verifies a padded upper-case email is stored trimmed and lowercased, and either case logs in.');

        const email = uniqueEmail('Case').toUpperCase();
        const user = { name: 'Case Customer', email: `  ${email}  `, password: VALID_PASSWORD };

        await test.step('Register: the email comes back trimmed and lowercased', async () => {
            await authApi.expectRegistered(await authApi.register(user), user);
        });

        await test.step('Log in with the lowercase and the upper-case email', async () => {
            await authApi.expectLoggedInAs(await authApi.login({ email: email.toLowerCase(), password: user.password }), { email: email.toLowerCase() });
            await authApi.expectLoggedInAs(await authApi.login({ email, password: user.password }), { email: email.toLowerCase() });
        });
    });

    // Steps (Alice exists):
    //  1. Register alice@shoplab.test
    //     → 409 EMAIL_TAKEN
    //  2. Register ALICE@SHOPLAB.TEST
    //     → 409 EMAIL_TAKEN (emails are lowercased first)
    test('3. registering a taken email returns 409, whatever its case', { tag: ['@auth', '@regression', '@api'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Registration API');
        await story('An email can only be registered once');
        await severity(Severity.CRITICAL);
        await description('Verifies registering an existing email, in any case, returns 409 EMAIL_TAKEN.');

        await test.step('Same case: 409 EMAIL_TAKEN', async () => {
            await authApi.expectEmailTaken(await authApi.register({ name: 'Copy', email: users.alice.email, password: VALID_PASSWORD }));
        });

        await test.step('Upper case: 409 EMAIL_TAKEN', async () => {
            await authApi.expectEmailTaken(await authApi.register({ name: 'Copy', email: users.alice.email.toUpperCase(), password: VALID_PASSWORD }));
        });
    });

    // The API has no "confirm password", so the UI-only row is left out.
    for (const invalid of invalidRegistrations.filter((row) => row.field !== 'confirmPassword')) {
        // Steps (no user yet):
        //  1. Register with valid data except <field> = <value>
        //     → 400 VALIDATION_ERROR, details.fields has only <field>, with its message
        test(`4. register refuses ${invalid.title}`, { tag: ['@auth', '@regression', '@api', '@validation'] }, async ({ authApi }) => {
            await epic('Authentication');
            await feature('Registration API');
            await story('Register validation: one message per field');
            await severity(Severity.NORMAL);
            await description(`Verifies POST /auth/register with ${invalid.title} returns 400 with "${invalid.message}" on ${invalid.field}.`);

            const user = { name: 'Invalid Customer', email: uniqueEmail('invalid'), password: VALID_PASSWORD, [invalid.field]: invalid.value };
            await authApi.expectValidationError(await authApi.register(user), { [invalid.field]: invalid.message });
        });
    }

    // Steps (no user yet):
    //  1. POST /auth/register {}
    //     → 400 VALIDATION_ERROR listing name, email and password
    //  2. Password exactly 8 characters with a number ("Passwor1")
    //     → 201
    test('4. register lists every missing field and accepts an 8-character password', { tag: ['@auth', '@regression', '@api', '@validation'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Registration API');
        await story('Register validation: one message per field');
        await severity(Severity.NORMAL);
        await description('Verifies an empty body lists all three fields, and a password of exactly 8 characters with a number is accepted.');

        await test.step('Empty body: name, email and password are listed', async () => {
            await authApi.expectValidationError(await authApi.register({}), { name: undefined, email: undefined, password: undefined });
        });

        await test.step('Boundary: an 8-character password is accepted', async () => {
            const user = { name: 'Boundary Customer', email: uniqueEmail('boundary'), password: 'Passwor1' };
            await authApi.expectRegistered(await authApi.register(user), user);
        });
    });

    // Steps (no user yet):
    //  1. POST /auth/register {name, email, password, role: "admin"}
    //     → 201 and user.role "customer" (unknown keys are stripped), never "admin"
    test('5. register cannot create an admin', { tag: ['@auth', '@regression', '@api', '@security'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Registration API');
        await story('Self-registration never grants admin');
        await severity(Severity.CRITICAL);
        await description('Verifies an extra role:"admin" in the register body is ignored: the new user is a customer.');

        const user = { name: 'Sneaky Customer', email: uniqueEmail('sneaky'), password: VALID_PASSWORD };
        // Current behaviour (ShopLab's register schema strips unknown keys): 201 with a customer.
        await authApi.expectRegistered(await authApi.register({ ...user, role: 'admin' }), user);
    });
});

test.describe('POST /auth/login', () => {
    // Steps (no user needed):
    //  1. POST /auth/register and POST /auth/login with the raw body "{oops"
    //     → 400 INVALID_JSON both times
    test('6. register and login reject a body that is not JSON', { tag: ['@auth', '@regression', '@api', '@validation'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Login API');
        await story('Malformed JSON is refused');
        await severity(Severity.MINOR);
        await description('Verifies both auth endpoints answer 400 INVALID_JSON to a body that is not JSON.');

        await test.step('Register: 400 INVALID_JSON', async () => {
            await authApi.expectInvalidJson(await authApi.registerRaw('{oops'));
        });

        await test.step('Login: 400 INVALID_JSON', async () => {
            await authApi.expectInvalidJson(await authApi.loginRaw('{oops'));
        });
    });

    // Steps (Alice, read-only):
    //  1. {"email":"bad"}
    //     → 400, fields.email "Enter a valid email address.", fields.password listed
    //  2. Alice's email, empty password
    //     → 400, fields.password "Password is required."
    //  3. ALICE@shoplab.test with the right password
    //     → 200 as Alice
    //  4. Right email, password in the wrong case
    //     → 401 INVALID_CREDENTIALS
    test('7. login validates the body, ignores email case and respects password case', { tag: ['@auth', '@regression', '@api'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Login API');
        await story('Login validation and email case');
        await severity(Severity.NORMAL);
        await description('Verifies login validation messages, that the email is case-insensitive and the password is case-sensitive.');

        await test.step('Malformed email, no password: 400 on both fields', async () => {
            await authApi.expectValidationError(await authApi.login({ email: 'bad' }), { email: authMessages.emailInvalid, password: undefined });
        });

        await test.step('Empty password: 400 "Password is required."', async () => {
            await authApi.expectValidationError(await authApi.login({ email: users.alice.email, password: '' }), { password: authMessages.passwordRequired });
        });

        await test.step('Upper-case email: 200', async () => {
            const email = users.alice.email.replace('alice', 'ALICE');
            await authApi.expectLoggedInAs(await authApi.login({ email, password: users.alice.password }), { email: users.alice.email });
        });

        await test.step('Password in the wrong case: 401', async () => {
            await authApi.expectInvalidCredentials(await authApi.login({ email: users.alice.email, password: users.alice.password.toLowerCase() }));
        });
    });

    // Steps (Alice, read-only):
    //  1. POST /auth/login {"email": "alice@shoplab.test"} (no password key)
    //     → 400, fields.password "Password is required."
    test('7a. login without a password says "Password is required."', { tag: ['@auth', '@regression', '@api', '@validation'] }, async ({ authApi }) => {
        // Known issue (plan, "Possible app issues" 3): a missing password key gets zod's raw
        // "Invalid input: expected string, received undefined" instead of "Password is required.".
        test.fail(true, 'ShopLab returns the raw zod message for a missing password');
        await epic('Authentication');
        await feature('Login API');
        await story('Login validation and email case');
        await severity(Severity.MINOR);
        await description('Verifies a login body without a password gets the friendly "Password is required." message.');

        await authApi.expectValidationError(await authApi.login({ email: users.alice.email }), { password: authMessages.passwordRequired });
    });

    // Steps (seeded users, read-only):
    //  1. Log in as Alice, Bob and the admin
    //     → 200 each; Alice {id: 1, customer}, Bob {customer}, admin {id: 3, "Admin User", admin}
    test('8. login returns the right role for each seeded account', { tag: ['@auth', '@regression', '@api'] }, async ({ authApi }) => {
        await epic('Authentication');
        await feature('Login API');
        await story('Each account gets its own role');
        await severity(Severity.CRITICAL);
        await description('Verifies the seeded customers log in as customers and the admin as an admin.');

        await test.step('Alice: customer, id 1', async () => {
            await authApi.expectLoggedInAs(await authApi.login(users.alice), { id: 1, email: users.alice.email, name: users.alice.name, role: 'customer' });
        });

        await test.step('Bob: customer', async () => {
            await authApi.expectLoggedInAs(await authApi.login(users.bob), { email: users.bob.email, name: users.bob.name, role: 'customer' });
        });

        await test.step('Admin: admin, id 3', async () => {
            await authApi.expectLoggedInAs(await authApi.login(users.admin), { id: 3, email: users.admin.email, name: users.admin.name, role: 'admin' });
        });
    });
});

test.describe('Token authentication', () => {
    // Steps (Alice, read-only GETs):
    //  1. GET /orders with Alice's bearer token
    //     → 200, includes SL-000001 and SL-000002
    //  2. GET /orders without credentials
    //     → 401 "Authentication required..."
    //  3. A token with its last character changed, and "Bearer garbage"
    //     → 401 "Invalid or expired bearer token."
    //  4. The token as the shoplab_session cookie
    //     → 200
    test('9. a login token authorises protected endpoints; a missing or tampered token does not', { tag: ['@auth', '@smoke', '@api', '@permissions'] }, async ({ authApi, ordersApi }) => {
        await epic('Authentication');
        await feature('Token authentication');
        await story('Bearer token and session cookie');
        await severity(Severity.BLOCKER);
        await description('Verifies a valid token (header or cookie) opens /orders, and a missing, tampered or garbage token is refused.');

        const { token } = await authApi.expectLoggedIn(await authApi.login(users.alice));

        await test.step('Bearer token: Alice\'s orders', async () => {
            await ordersApi.expectOrdersInclude(await ordersApi.list({ bearer: token }), ['SL-000001', 'SL-000002']);
        });

        await test.step('No credentials: 401', async () => {
            await ordersApi.expectAuthenticationRequired(await ordersApi.list());
        });

        await test.step('Tampered or garbage token: 401', async () => {
            const lastCharacter = token.slice(-1);
            const tampered = token.slice(0, -1) + (lastCharacter === 'A' ? 'B' : 'A');
            await ordersApi.expectInvalidToken(await ordersApi.list({ bearer: tampered }));
            await ordersApi.expectInvalidToken(await ordersApi.list({ bearer: 'garbage' }));
        });

        await test.step('The same token as the session cookie: Alice\'s orders', async () => {
            await ordersApi.expectOrdersInclude(await ordersApi.list({ cookie: token }), ['SL-000001', 'SL-000002']);
        });
    });
});
