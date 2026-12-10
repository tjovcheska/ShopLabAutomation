// Logging in and out through the UI: the ?next= redirect, the session cookie,
// and who may open /admin. Plan: test-plans/registration-and-login.md, cases 10–18 and 30.
// Every test starts logged out; nothing logs Alice out of a shared session.
import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from '../src/fixtures/pages.fixture';
import { authMessages, incompleteLogins, unsafeNextValues } from '../src/data/auth';
import { uniqueEmail } from '../src/utils/unique';
import { users } from '../src/utils/users';

test.describe('Login', () => {
    // Steps (logged out):
    //  1. Open /cart
    //     → /login?next=%2Fcart and "Please log in to continue."
    //  2. Log in as Alice
    //     → /cart; the header shows "Account" and "Log out"
    test('10. a guest sent to log in returns to the page they asked for', { tag: ['@auth', '@smoke'] }, async ({ cartPage, loginPage }) => {
        await epic('Authentication');
        await feature('Login');
        await story('Log in and continue where you were');
        await severity(Severity.CRITICAL);
        await description('Verifies a guest opening /cart is sent to /login?next=/cart and lands back on /cart after logging in.');

        await test.step('Open the cart: the login page asks to log in to continue', async () => {
            await cartPage.open();
            await loginPage.expectRedirectedHere('/cart');
        });

        await test.step('Log in: back on the cart, logged in', async () => {
            await loginPage.login(users.alice.email, users.alice.password);
            await cartPage.expectLoaded();
            await cartPage.header.expectLoggedIn();
        });
    });

    // Steps (logged out):
    //  1. Log in with an unknown email
    //     → "Invalid email or password." (same as a wrong password); still /login; header shows "Log in"
    test('11. an unknown email gets the same error as a wrong password', { tag: ['@auth', '@regression', '@security'] }, async ({ loginPage }) => {
        await epic('Authentication');
        await feature('Login');
        await story('Login does not reveal which emails exist');
        await severity(Severity.NORMAL);
        await description('Verifies an unknown email gets exactly the same error as a wrong password.');

        await loginPage.open();
        await loginPage.login(uniqueEmail('nobody'), users.alice.password);

        await loginPage.expectLoginError(authMessages.invalidCredentials);
        await loginPage.header.expectLoggedOut();
    });

    for (const attempt of incompleteLogins) {
        // Steps (logged out, page hydrated):
        //  1. Submit the form with <attempt>
        //     → "Enter your email and password."; still /login; no session cookie
        test(`12. an incomplete form is refused: ${attempt.title}`, { tag: ['@auth', '@regression', '@validation'] }, async ({ loginPage }) => {
            await epic('Authentication');
            await feature('Login');
            await story('Incomplete login forms are refused');
            await severity(Severity.NORMAL);
            await description(`Verifies a login form with ${attempt.title} shows "Enter your email and password." and starts no session.`);

            await loginPage.open();
            await loginPage.login(attempt.email, attempt.password);

            await loginPage.expectLoginError(authMessages.loginIncomplete);
            await loginPage.expectNoSession();
        });
    }

    // Steps (logged out):
    //  1. Log in with "  ALICE@shoplab.test  " and the right password
    //     → /account, "Welcome back, Alice Anderson!"
    test('13. login ignores email case and surrounding spaces', { tag: ['@auth', '@regression'] }, async ({ loginPage, accountPage }) => {
        await epic('Authentication');
        await feature('Login');
        await story('Emails are normalised');
        await severity(Severity.NORMAL);
        await description('Verifies a padded, upper-case email still logs Alice in.');

        await loginPage.open();
        await loginPage.login(`  ${users.alice.email.replace('alice', 'ALICE')}  `, users.alice.password);

        await accountPage.expectWelcomeMessageFor(users.alice.name);
    });

    for (const next of unsafeNextValues) {
        // Steps (logged out):
        //  1. Open /login?next=<unsafe value> and log in as Alice
        //     → /account on ShopLab; no request was sent to evil.example
        test(`14. an unsafe next cannot redirect away from ShopLab: ${next}`, { tag: ['@auth', '@regression', '@security'] }, async ({ loginPage, accountPage }) => {
            await epic('Authentication');
            await feature('Login');
            await story('Open redirects are blocked');
            await severity(Severity.CRITICAL);
            await description(`Verifies logging in with next=${next} lands on /account and never contacts evil.example.`);

            loginPage.recordRequestsTo('evil.example');
            await loginPage.open(next);
            await loginPage.login(users.alice.email, users.alice.password);

            await accountPage.expectLoaded();
            await loginPage.expectNoRequestsTo('evil.example');
        });
    }

    // Steps (a new customer, registered through the API, logged in through the UI):
    //  1. "Log out"
    //     → /; the header shows "Log in"; no session cookie
    //  2. Browser back to /account
    //     → /login?next=%2Faccount (no cached private page)
    //  3. Open /account
    //     → /login?next=%2Faccount
    test('15. logging out ends the session', { tag: ['@auth', '@regression'] }, async ({ newCustomer, loginPage, accountPage, homePage }) => {
        await epic('Authentication');
        await feature('Logout');
        await story('Logging out ends the session');
        await severity(Severity.CRITICAL);
        await description('Verifies logging out clears the cookie and /account is no longer reachable, even with the back button.');

        await loginPage.open();
        await loginPage.login(newCustomer.email, newCustomer.password);
        await accountPage.expectWelcomeMessageFor(newCustomer.name);

        await test.step('Log out: home page, logged out, no session cookie', async () => {
            await accountPage.header.logout();
            await homePage.expectLoaded();
            await homePage.header.expectLoggedOut();
            await homePage.expectNoSession();
        });

        await test.step('Browser back: the account page sends you to log in', async () => {
            await homePage.goBack();
            await loginPage.expectRedirectedHere('/account');
        });

        await test.step('Open /account: the login page', async () => {
            await accountPage.open();
            await loginPage.expectRedirectedHere('/account');
        });
    });

    // Steps (Alice logged in):
    //  1. Open /login
    //     → /account
    //  2. Open /login?next=%2Fcart
    //     → /cart
    //  3. Open /register
    //     → /account
    test('16. a logged-in user who opens /login or /register is redirected', { tag: ['@auth', '@regression'] }, async ({ loginPage, registerPage, accountPage, cartPage }) => {
        await epic('Authentication');
        await feature('Login');
        await story('Logged-in users skip the login page');
        await severity(Severity.MINOR);
        await description('Verifies a logged-in user opening /login or /register goes to next, or to /account.');

        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await accountPage.expectLoaded();

        await test.step('/login: the account page', async () => {
            await loginPage.open();
            await accountPage.expectLoaded();
        });

        await test.step('/login?next=/cart: the cart', async () => {
            await loginPage.open('/cart');
            await cartPage.expectLoaded();
        });

        await test.step('/register: the account page', async () => {
            await registerPage.open();
            await accountPage.expectLoaded();
        });
    });

    // Steps (Alice logged in):
    //  1. Reload
    //     → still /account, welcome text
    //  2. Open /account in a new tab
    //     → logged in there too
    //  3. Read the cookies
    //     → shoplab_session is HttpOnly, SameSite=Lax, path /, expires in about 7 days; not in document.cookie
    test('17. the session survives a reload and a new tab, and the cookie is HttpOnly', { tag: ['@auth', '@regression', '@security'] }, async ({ loginPage, accountPage }) => {
        await epic('Authentication');
        await feature('Session');
        await story('The session cookie');
        await severity(Severity.CRITICAL);
        await description('Verifies the session survives a reload and a new tab, and the cookie is HttpOnly, SameSite=Lax and lasts 7 days.');

        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await accountPage.expectWelcomeMessageFor(users.alice.name);

        await test.step('Reload: still logged in', async () => {
            await accountPage.reload();
            await accountPage.expectWelcomeMessageFor(users.alice.name);
        });

        await test.step('New tab: logged in without logging in again', async () => {
            const newTab = await accountPage.openInNewTab();
            await newTab.expectWelcomeMessageFor(users.alice.name);
        });

        await test.step('The cookie is HttpOnly, SameSite=Lax and lasts 7 days', async () => {
            await accountPage.expectSecureSessionCookie();
        });
    });

    // Steps (logged out):
    //  1. Log in as the admin, open /admin
    //     → 200, "Admin dashboard"
    //  2. Log out, log in as Alice, open /admin
    //     → 403, "Access denied"
    test('18. an admin can open the admin area; a customer cannot', { tag: ['@auth', '@regression', '@permissions'] }, async ({ loginPage, accountPage, adminPage, accessDeniedPage }) => {
        await epic('Authentication');
        await feature('Permissions');
        await story('Only admins open /admin');
        await severity(Severity.CRITICAL);
        await description('Verifies the admin sees the admin dashboard and a customer gets the 403 "Access denied" page.');

        await test.step('Admin: the dashboard', async () => {
            await loginPage.open();
            await loginPage.login(users.admin.email, users.admin.password);
            await accountPage.expectLoaded();
            await adminPage.expectLoaded(await adminPage.open());
            await adminPage.header.logout();
        });

        await test.step('Customer: 403 "Access denied"', async () => {
            await loginPage.open();
            await loginPage.login(users.alice.email, users.alice.password);
            await accountPage.expectLoaded();
            await accessDeniedPage.expectShown(await adminPage.open());
        });
    });

    // Steps (logged out):
    //  1. Log in as Alice; GET /api/v1/orders with the browser's cookies
    //     → 200 with SL-000001 and SL-000002
    //  2. "Log out"; the same call
    //     → 401 UNAUTHORIZED
    test('30. a browser session also authorises the API', { tag: ['@auth', '@regression', '@api'] }, async ({ loginPage, accountPage, browserOrdersApi }) => {
        await epic('Authentication');
        await feature('Session');
        await story('The session cookie works for the API');
        await severity(Severity.NORMAL);
        await description('Verifies the browser session cookie authorises GET /api/v1/orders, and stops doing so after logging out.');

        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await accountPage.expectLoaded();

        await test.step('Logged in: the API returns Alice\'s orders', async () => {
            await browserOrdersApi.expectOrdersInclude(await browserOrdersApi.list(), ['SL-000001', 'SL-000002']);
        });

        await test.step('Logged out: the API answers 401', async () => {
            await accountPage.header.logout();
            await browserOrdersApi.expectAuthenticationRequired(await browserOrdersApi.list());
        });
    });

    // Steps (a new customer, logged in through the UI):
    //  1. Copy the session token, then "Log out"
    //  2. GET /api/v1/orders with the copied token as a bearer token
    //     → 401 "Invalid or expired bearer token." (the token was revoked)
    test('30a. logging out revokes the session token', { tag: ['@auth', '@regression', '@api', '@security'] }, async ({ newCustomer, loginPage, accountPage, ordersApi }) => {
        // Known issue (plan, "Possible app issues" 1): sessions are stateless signed tokens that
        // live 7 days. "Log out" only deletes the browser's cookie, so a copied token keeps working.
        test.fail(true, 'ShopLab does not revoke a session token on logout');
        await epic('Authentication');
        await feature('Logout');
        await story('Logging out ends the session');
        await severity(Severity.NORMAL);
        await description('Verifies a session token copied before logging out no longer authorises the API afterwards.');

        await loginPage.open();
        await loginPage.login(newCustomer.email, newCustomer.password);
        await accountPage.expectLoaded();

        const token = await accountPage.sessionToken();
        await accountPage.header.logout();

        await ordersApi.expectInvalidToken(await ordersApi.list({ bearer: token }));
    });
});
