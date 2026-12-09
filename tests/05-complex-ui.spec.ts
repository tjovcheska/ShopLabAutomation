import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import path from "path";
import { test } from "../src/fixtures/pages.fixture";
import { users } from "../src/utils/users";

test.describe('as an existing customer @existing-customer', () => {
    test.beforeEach(async ({ loginPage, productsPage }) => {
        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await productsPage.open();
        await productsPage.expectProductCount(12);
    });

    test('hover: the "Products" categoty menu appears only on hover, and a category opens its filtered list', { tag: ['@smoke', '@hover']}, async({
        homePage,
        productsPage
    }) => {
        await epic('Product Catalog');
        await feature('Category Navigation');
        await story('Customer opens a category from the hover menu');
        await severity(Severity.NORMAL);
        await description('Verifies the Products category menu appears only on hover and a category opens its filtered list.');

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

test.describe('as a new customer @new-customer', () => {
    test.beforeEach(async ({ registerPage }) => {
        await registerPage.registerNewCustomer('New Customer');
    });

    test('upload: a new customer uploads a profile picture', async({ accountPage }) => {
        await epic('Account');
        await feature('Profile Picture');
        await story('New customer uploads a profile picture');
        await severity(Severity.NORMAL);
        await description('Verifies a new customer can upload a profile picture and it is shown on the account page.');

        const filePath = path.resolve(__dirname, '../src/data/files/1000_F_961697523_EFd1m8P4tdcwB0TYvlQAagqKR1xHSuwk.webp')
        await test.step('No profile picture yet', async () => {
            await accountPage.expectNoProfilePicture();
        });

        await test.step('Choose a profile picture and upload it', async () => {
            await accountPage.uploadProfilePicture(filePath);
        });

        await test.step('The picture is saved and shown on account page', async () => {
            await accountPage.expectProfilePicture('1000_F_961697523_EFd1m8P4tdcwB0TYvlQAagqKR1xHSuwk.webp');
        });
    });
});