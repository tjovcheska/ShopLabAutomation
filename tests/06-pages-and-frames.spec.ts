import { test } from "../src/fixtures/pages.fixture";
import { SizeGuidePage } from "../src/pages/SizeGuidePage";
import { users } from "../src/utils/users";

test.describe('as an existing customer: new tab', () => {
    test.beforeEach(async ({ loginPage, productDetailPage }) => {
        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await productDetailPage.open('4k-monitor')
    });

    test.only('new tab: "Size guide" opens in a second tab, and closing it leaves the product page as it was', async({ productDetailPage }) => {
        let sizeGuide: SizeGuidePage;

        await test.step('Click "Size guide": second tab opens', async () => {
            sizeGuide = await productDetailPage.openSizeGuide();
            await productDetailPage.expectOpenTabs(2);
        });

        await test.step('The new tab show the size guide', async () => {
            await sizeGuide.expectFor('4k-monitor', '4K Monitor');
        });

        await test.step('Close the size guide: one tab is left open', async () => {
            await sizeGuide.close();
            await productDetailPage.expectOpenTabs(1);
        });

        await test.step('The original tab still shows the product page', async () => {
            await productDetailPage.expectLoaded('4k-monitor');
        });
    });
});