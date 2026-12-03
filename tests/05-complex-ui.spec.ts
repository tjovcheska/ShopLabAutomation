import { test } from "../src/fixtures/pages.fixture";
import { users } from "../src/utils/users";

test.describe('as an existing customer', { tag: '@existing-customer'}, () => {
    test.beforeEach(async ({ loginPage, productsPage }) => {
        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await productsPage.open();
        await productsPage.expectProductCount(12);
    });

    test.only('hover: the "Products" categoty menu appears only on hover, and a category opens its filtered list', { tag: ['@smoke', '@hover']}, async({
        homePage,
        productsPage
    }) => {
        await test.step('Open the homepage: the category menu is hidden', async () => {
            await homePage.open();
            await homePage.header.expectCategoryMenuHidden();
        });

        await test.step('Hover "Products: the category menu appears"', async () => {
            await homePage.header.openCategoryMenu();
            await homePage.header.expectCategoryMenuVisible();
        });

        await test.step('Click "Books": the product list is filtered by Books', async () => {
            await homePage.header.openCategory("Books");
            await productsPage.expectFilteredBy("Books");
        });
    });
});