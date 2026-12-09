import { epic, feature, story, severity, description, Severity } from 'allure-js-commons';
import { test } from "../src/fixtures/pages.fixture";
import { SizeGuidePage } from "../src/pages/SizeGuidePage";
import { users } from "../src/utils/users";
import { cards } from "../src/data/cards";

test.describe('as an existing customer: new tab', () => {
    test.beforeEach(async ({ loginPage, productDetailPage }) => {
        await loginPage.open();
        await loginPage.login(users.alice.email, users.alice.password);
        await productDetailPage.open('4k-monitor')
    });

    test('new tab: "Size guide" opens in a second tab, and closing it leaves the product page as it was', async({ productDetailPage }) => {
        await epic('Product Catalog');
        await feature('Product Detail');
        await story('Customer opens the size guide in a new tab');
        await severity(Severity.MINOR);
        await description('Verifies the Size guide opens in a second tab and closing it leaves the product page unchanged.');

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

// The payment form lives in an <iframe>: page.getBy... can't see inside it, frameLocator() can.
test.describe('as a new customer: the payment iframe', () => {
    const customerName = 'New Customer';

    test.beforeEach(async ({ registerPage, productDetailPage, checkoutPage }) => {
        await registerPage.registerNewCustomer(customerName);

        await test.step('Add a Classic T-Shirt to the cart', async () => {
            await productDetailPage.open('classic-t-shirt');
            await productDetailPage.addToCart();
            await productDetailPage.header.expectCartCount(1);
        });

        await test.step('Fill shipping and delivery to reach the "Payment" step', async () => {
            await checkoutPage.open();
            await checkoutPage.fillShipping({
                fullName: customerName,
                address: '1 Main Street',
                city: 'Springfield',
                postalCode: '62701',
                country: 'United States',
                region: 'Illinois',
            });
            await checkoutPage.chooseDelivery('Standard', 3);
            await checkoutPage.expectOnStep('Payment');
        });
    });

    test('iframe: the card form is only reachable through frameLocator(); a declined card, then an approved one', async ({ checkoutPage }) => {
        await epic('Checkout');
        await feature('Payment');
        await story('New customer pays with a declined then an approved card');
        await severity(Severity.BLOCKER);
        await description('Verifies the card form inside the payment iframe declines a bad card and approves a valid one.');

        const { paymentFrame } = checkoutPage;

        await test.step('The card field is inside the iframe, not on the page', async () => {
            await paymentFrame.expectCardFieldOnlyInsideFrame();
        });

        await test.step('Pay with a card that gets declined', async () => {
            await checkoutPage.pay(cards.declined);
            await paymentFrame.expectDeclined();
        });

        await test.step('Pay again with a card that gets approved', async () => {
            await checkoutPage.pay(cards.approved);
            await paymentFrame.expectApproved('4242');
        });

        await test.step('The page outside the frame confirms the payment too', async () => {
            await checkoutPage.expectPaymentApproved();
        });
    });
});
