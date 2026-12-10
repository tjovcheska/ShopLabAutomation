// Registering through the UI: the happy path, the browser-side validation, a
// taken email, and ?next=. Plan: test-plans/registration-and-login.md, cases 19–29.
// Every registration uses a fresh uniqueEmail(); nothing touches Alice or Bob.
import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from '../src/fixtures/pages.fixture';
import { authMessages, invalidRegistrations, VALID_PASSWORD } from '../src/data/auth';
import { uniqueEmail } from '../src/utils/unique';
import { users } from '../src/utils/users';

/** A complete, valid form for a brand-new customer. */
function validRegistration(name = 'New Customer') {
    return { name, email: uniqueEmail('customer'), password: VALID_PASSWORD, confirmPassword: VALID_PASSWORD };
}

test.describe('Registration', () => {
    // Steps (logged out):
    //  1. Open /register, fill in all four fields, "Create account"
    //     → /account, "Welcome back, New Customer!", the email is shown;
    //       the header shows "Log out" and "Cart, 0 items"
    test('19. a new customer registers and is logged in on the account page', { tag: ['@auth', '@smoke'] }, async ({ registerPage, accountPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('A new customer registers');
        await severity(Severity.BLOCKER);
        await description('Verifies registering logs the new customer in on /account with their name, email and an empty cart.');

        const user = validRegistration();

        await test.step('Fill in the form and create the account', async () => {
            await registerPage.open();
            await registerPage.register(user);
        });

        await test.step('The account page welcomes the new customer, who is logged in', async () => {
            await accountPage.expectWelcomeMessageFor(user.name);
            await accountPage.expectEmail(user.email);
            await accountPage.header.expectLoggedIn();
            await accountPage.header.expectCartCount(0);
        });
    });

    // Steps (logged out):
    //  1. Register, then "Log out"
    //     → /
    //  2. Log in with the same email and password
    //     → /account, "Welcome back, New Customer!"
    test('20. a customer who registered can log out and log in again', { tag: ['@auth', '@smoke'] }, async ({ registerPage, accountPage, homePage, loginPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('A new customer registers');
        await severity(Severity.CRITICAL);
        await description('Verifies the credentials chosen at registration work for a later login.');

        const user = validRegistration();

        await test.step('Register and log out', async () => {
            await registerPage.open();
            await registerPage.register(user);
            await accountPage.expectLoaded();
            await accountPage.header.logout();
            await homePage.expectLoaded();
        });

        await test.step('Log in again with the same credentials', async () => {
            await loginPage.open();
            await loginPage.login(user.email, user.password);
            await accountPage.expectWelcomeMessageFor(user.name);
        });
    });

    // Steps (logged out, page hydrated):
    //  1. Record POSTs to /register; click "Create account" on the empty form
    //     → all four fields show their error and are aria-invalid; nothing was posted; still /register
    test('21. submitting an empty form shows every error without calling the server', { tag: ['@auth', '@regression', '@validation'] }, async ({ registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('The form is checked in the browser');
        await severity(Severity.NORMAL);
        await description('Verifies an empty register form shows all four errors and never reaches the server.');

        await registerPage.open();
        registerPage.recordSubmissions();
        await registerPage.submit();

        await registerPage.expectFieldErrors({
            name: authMessages.nameRequired,
            email: authMessages.emailRequired,
            password: authMessages.passwordTooShort,
            confirmPassword: authMessages.confirmRequired,
        });
        await registerPage.expectNotSubmitted();
    });

    for (const invalid of invalidRegistrations) {
        // Steps (logged out, page hydrated):
        //  1. Fill in a valid form except <field> = <value> (a bad password is typed in both boxes), submit
        //     → only <field> is aria-invalid, described by its message; still /register
        test(`22. the form refuses ${invalid.title}`, { tag: ['@auth', '@regression', '@validation'] }, async ({ registerPage }) => {
            await epic('Authentication');
            await feature('Registration');
            await story('The form is checked in the browser');
            await severity(Severity.NORMAL);
            await description(`Verifies ${invalid.title} shows "${invalid.message}" on that field only.`);

            await registerPage.open();
            registerPage.recordSubmissions();
            const form = { ...validRegistration(), [invalid.field]: invalid.value };
            // A bad password goes in both boxes, or "Passwords do not match." would show too.
            if (invalid.field === 'password') form.confirmPassword = invalid.value;
            await registerPage.fillForm(form);
            await registerPage.submit();

            await registerPage.expectFieldErrors({ [invalid.field]: invalid.message });
            await registerPage.expectNotSubmitted();
        });
    }

    // Steps (logged out, page hydrated):
    //  1. Empty name, email "bad", password Password123, confirmation Password999 → submit
    //     → name, email and "Passwords do not match." all show at once; password is valid
    test('23. "Passwords do not match" shows together with other errors', { tag: ['@auth', '@regression', '@validation'] }, async ({ registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('The form is checked in the browser');
        await severity(Severity.MINOR);
        await description('Verifies the password mismatch is reported alongside the other field errors, not after them.');

        await registerPage.open();
        await registerPage.fillForm({ name: '', email: 'bad', password: VALID_PASSWORD, confirmPassword: 'Password999' });
        await registerPage.submit();

        await registerPage.expectFieldErrors({
            name: authMessages.nameRequired,
            email: authMessages.emailInvalid,
            confirmPassword: authMessages.passwordsDontMatch,
        });
    });

    // Steps (logged out, page hydrated):
    //  1. Submit the empty form
    //     → 4 errors
    //  2. Type a valid name
    //     → the name error goes without resubmitting; the others stay
    //  3. Password "Pass1", then "Password123"
    //     → "Password must be at least 8 characters.", then cleared
    //  4. Confirmation "Password12", then "Password123"
    //     → "Passwords do not match.", then cleared
    test('24. after a failed submit, errors clear as the user fixes each field', { tag: ['@auth', '@regression', '@dynamic'] }, async ({ registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('Errors update live after a failed submit');
        await severity(Severity.MINOR);
        await description('Verifies that after a failed submit each error updates as the user types, without resubmitting.');

        await test.step('Submit the empty form: four errors', async () => {
            await registerPage.open();
            await registerPage.submit();
            await registerPage.expectFieldErrors({
                name: authMessages.nameRequired,
                email: authMessages.emailRequired,
                password: authMessages.passwordTooShort,
                confirmPassword: authMessages.confirmRequired,
            });
        });

        await test.step('Type a name: its error disappears, the others stay', async () => {
            await registerPage.fillField('name', 'New Customer');
            await registerPage.expectFieldErrors({
                email: authMessages.emailRequired,
                password: authMessages.passwordTooShort,
                confirmPassword: authMessages.confirmRequired,
            });
        });

        await test.step('Type a short password, then a valid one: the error updates, then clears', async () => {
            await registerPage.fillField('password', 'Pass1');
            await registerPage.expectFieldError('password', authMessages.passwordTooShort);
            await registerPage.fillField('password', VALID_PASSWORD);
            await registerPage.expectFieldValid('password');
        });

        await test.step('Type a different confirmation, then the right one: mismatch, then cleared', async () => {
            await registerPage.fillField('confirmPassword', 'Password12');
            await registerPage.expectFieldError('confirmPassword', authMessages.passwordsDontMatch);
            await registerPage.fillField('confirmPassword', VALID_PASSWORD);
            await registerPage.expectFieldErrors({ email: authMessages.emailRequired });
        });
    });

    // Steps (logged out):
    //  1. Valid name and passwords, email ALICE@shoplab.test → submit
    //     → the email field shows "An account with this email already exists."; still /register;
    //       name and email are kept; no session cookie
    test('25. registering a taken email shows the error on the email field and keeps the input', { tag: ['@auth', '@regression'] }, async ({ registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('An email can only be registered once');
        await severity(Severity.CRITICAL);
        await description('Verifies a taken email (in another case) is reported on the email field, the input is kept and no session starts.');

        const user = { ...validRegistration('Alice Copy'), email: users.alice.email.replace('alice', 'ALICE') };

        await registerPage.open();
        await registerPage.register(user);

        await registerPage.expectEmailTaken();
        await registerPage.expectFormKeeps({ name: user.name, email: user.email });
        await registerPage.expectNoSession();
    });

    // Steps (logged out):
    //  1. Look at the Password field
    //     → described by "At least 8 characters, including a number."
    //  2. Look at the input types
    //     → both passwords type="password"; Email type="email", autocomplete="email"
    test('26. the password field shows its hint and masks the input', { tag: ['@auth', '@regression', '@a11y'] }, async ({ registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('The form is accessible');
        await severity(Severity.MINOR);
        await description('Verifies the password hint is announced and both password fields are masked.');

        await registerPage.open();

        await registerPage.expectPasswordHint();
        await registerPage.expectInputTypes();
    });

    // Steps (logged out):
    //  1. Open /cart, then "Create an account"
    //     → /register?next=%2Fcart
    //  2. Register
    //     → /cart, "Your cart is empty."
    test('27. registration keeps next and returns the new customer to it', { tag: ['@auth', '@regression'] }, async ({ cartPage, loginPage, registerPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('Register and continue where you were');
        await severity(Severity.NORMAL);
        await description('Verifies a guest sent from /cart to log in can register instead and lands back on their (empty) cart.');

        await test.step('Open the cart, choose "Create an account"', async () => {
            await cartPage.open();
            await loginPage.expectRedirectedHere('/cart');
            await loginPage.openCreateAccount();
            await registerPage.expectLoaded('/cart');
        });

        await test.step('Register: back on the empty cart', async () => {
            await registerPage.register(validRegistration());
            await cartPage.expectEmpty();
        });
    });

    // Steps (logged out):
    //  1. Register as "  Jane Tester  "
    //     → "Welcome back, Jane Tester!"
    test('28. the full name is trimmed', { tag: ['@auth', '@regression'] }, async ({ registerPage, accountPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('A new customer registers');
        await severity(Severity.MINOR);
        await description('Verifies spaces around the full name are not stored.');

        await registerPage.open();
        await registerPage.register(validRegistration('  Jane Tester  '));

        await accountPage.expectWelcomeMessageFor('Jane Tester');
    });

    // Steps (a new customer, registered through the API):
    //  1. Log in through /login with the same credentials
    //     → /account, "Welcome back, New Customer!"
    test('29. a user created through the API can log in through the UI', { tag: ['@auth', '@regression'] }, async ({ newCustomer, loginPage, accountPage }) => {
        await epic('Authentication');
        await feature('Registration');
        await story('API and UI share accounts');
        await severity(Severity.NORMAL);
        await description('Verifies a customer registered with POST /auth/register can log in through the login page.');

        await loginPage.open();
        await loginPage.login(newCustomer.email, newCustomer.password);

        await accountPage.expectWelcomeMessageFor(newCustomer.name);
    });
});
