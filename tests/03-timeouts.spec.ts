import { test as pagesTest } from '../src/fixtures/pages.fixture';
import { ProductsPage } from '../src/pages/ProductsPage';
import { expect } from '@playwright/test';

// Navigation timeout
pagesTest.describe('navigation timeout', () => {
    pagesTest.use({ navigationTimeout: 3000 });

    pagesTest.fail('FAIL: goto() fails when the page takes longer than navigatyionTimepout', async ( {page} ) => {
        await page.goto('/products?delay=6000', { waitUntil: 'networkidle'});
    });

    pagesTest('PASS: goto() fails when the page takes longer than navigatyionTimepout', async ( {page} ) => {
        await page.goto('/products?delay=6000', { waitUntil: 'networkidle', timeout: 10000 });
    });
});

// Fixture timeout
const test = pagesTest.extend<{
    loadedProducts: ProductsPage,
    slowLoadedProducts: ProductsPage
}>({
    // Fixture with a 3s limit, but the products list need 6s to load
    loadedProducts:[
        async({ page }, use) => {
        const productsPage = new ProductsPage(page);
        await productsPage.goto('/products?delay=6000');
        await expect(productsPage.productCard).toHaveCount(12, { timeout: 10000 });
        await use(productsPage);
        },
        { timeout: 3000 }
    ],
    // Fixture with enough time
    slowLoadedProducts:[
        async({ page }, use) => {
        const productsPage = new ProductsPage(page);
        await productsPage.goto('/products?delay=6000');
        await expect(productsPage.productCard).toHaveCount(12, { timeout: 10000 });
        await use(productsPage);
        },
        { timeout: 15000}
    ]
});

test.describe('navigation timeout', () => {
    test.fail('a fixture fails when its setup is slower than its own timeout', async ({ loadedProducts }) => {
        await expect(loadedProducts.resultsSummary).toHaveText('Showing 1–12 of 40 products');
    });

    test('a fixture pass when its setup is longer than its own timeout', async ({ slowLoadedProducts }) => {
        await expect(slowLoadedProducts.resultsSummary).toHaveText('Showing 1–12 of 40 products');
    });
});
