import { expect, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class CartPage extends BasePage {
    readonly heading: Locator;
    readonly emptyMessage: Locator;

    constructor(page: Page) {
        super(page);

        this.heading = page.getByRole('heading', { level: 1, name: 'Your cart' });
        this.emptyMessage = page.getByText('Your cart is empty.');
    }

    /** Guests are redirected to /login?next=%2Fcart. */
    async open(): Promise<void> {
        await this.goto('/cart');
    }

    async expectLoaded(): Promise<void> {
        await expect(this.page).toHaveURL('/cart');
        await expect(this.heading).toBeVisible();
    }

    async expectEmpty(): Promise<void> {
        await this.expectLoaded();
        await expect(this.emptyMessage).toBeVisible();
    }
}
