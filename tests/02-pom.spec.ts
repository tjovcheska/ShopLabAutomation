import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from '../src/fixtures/pages.fixture';
import { users } from '../src/utils/users';

test('successful login', async ({ loginPage, accountPage }) => {
    await epic('Authentication');
    await feature('Login (POM)');
    await story('Registered user logs in with valid credentials');
    await severity(Severity.CRITICAL);
    await description('Verifies a registered user can log in and sees the welcome message on the account page.');

    await loginPage.open();
    await loginPage.login(users.alice.email, users.alice.password);

    await accountPage.expectWelcomeMessageFor(users.alice.name);
});

test('login with a wrong password', async ({ loginPage }) => {
    await epic('Authentication');
    await feature('Login (POM)');
    await story('User enters a wrong password');
    await severity(Severity.CRITICAL);
    await description('Verifies login with a wrong password shows an invalid credentials error.');

    await loginPage.open();
    await loginPage.login(users.alice.email, 'WrongPassword1!');

    await loginPage.expectLoginError('Invalid email or password.');
});

test('Search opens the product page', async ({ homePage, productsPage }) => {
    await epic('Product Catalog');
    await feature('Search (POM)');
    await story('User searches and opens a product');
    await severity(Severity.NORMAL);
    await description('Verifies searching for a product and opening it loads the product detail page.');

    await homePage.open();
    await homePage.search('mug');
    await homePage.openProduct('Ceramic Mug');

    await productsPage.expectLoaded('ceramic-mug', 'Ceramic Mug');
});
