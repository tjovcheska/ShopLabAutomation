import { test } from "../src/fixtures/pages.fixture";
import { users } from "../src/utils/users";

test.describe('as an existing customer', { tag: '@existing-customer'}, () => {
    test.beforeEach(async ({ loginPage, productsPage }) => {
        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await productsPage.open();
        await productsPage.expectProductCount(12);
    });

    test('strict mode: "Add to cart" buttion matches 12 buttons and click refuses to guess', { tag: ['@smoke', '@strict-mode']}, async ({ productsPage }) => {
        await productsPage.expectAddToCartRefusesToGuess(12);
        await productsPage.expectOneAddToCartButton('Bike Helmet');
    });

    test('filter: hasText matches a substring (2 mugs)', { tag: ['@regression', '@filer'] }, async ({ productsPage, searchResultsPage }) => {
        await productsPage.header.search('mug');
        await searchResultsPage.expectLoadedFor('mug');
        await searchResultsPage.expectResultCards(2);

        // filter({ hasText: "Ceramic Mug" }): both cards match
        await searchResultsPage.expectResultsWithText("Ceramic Mug", 2);

        // filter({ has: exact heading "Ceramic Mug" }): only one card
        await searchResultsPage.expectResultNamed("Ceramic Mug", 1);

        // filter({ hasText: "Mug" }).filter({ hasNotText: "Set" }): only one card
        await searchResultsPage.expectResultsWithTextButNot('Mug', 'Set', 1);

    });
});