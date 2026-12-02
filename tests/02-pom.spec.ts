import { test } from '../src/fixtures/pages.fixture';
import { users } from '../src/utils/users';

test('successful login', async ({ loginPage, accountPage }) => {
    await loginPage.open();
    await loginPage.login(users.alice.email, users.alice.password);

    await accountPage.expectWelcomeMessageFor(users.alice.name);
});

test('login with a wrong password', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.login(users.alice.email, 'WrongPassword1!');

    await loginPage.expectLoginError('Invalid email or password.');
});

test('Search opens the product page', async ({ homePage, productsPage }) => {
    await homePage.open();
    await homePage.search('mug');
    await homePage.openProduct('Ceramic Mug');

    await productsPage.expectLoaded('ceramic-mug', 'Ceramic Mug');
});
