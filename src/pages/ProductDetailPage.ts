import { expect, Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { SizeGuidePage } from "./SizeGuidePage";

export class ProductDetailPage extends BasePage {
    readonly sizeGuideLink: Locator;
    readonly quantityInput: Locator;
    readonly addToCartButton: Locator;

    constructor(page: Page) {
        super(page);

        this.sizeGuideLink = this.page.getByRole('link', { name: 'Size guide' });
        const main = page.getByRole('main');
        this.quantityInput = main.getByRole('spinbutton', { name: 'Quantity' });
        this.addToCartButton = main.getByRole('button', { name: 'Add to cart' });
    }

    async open(slug: string): Promise<void> {
        await this.goto(`/products/${slug}`);
    }

    async openSizeGuide(): Promise<SizeGuidePage> {
        const newTabPromise = this.page.context().waitForEvent('page');
        await this.sizeGuideLink.click();
        return new SizeGuidePage(await newTabPromise);
    }

    async addToCart(quantity = 1): Promise<void> {
        await this.quantityInput.fill(String(quantity));
        await this.addToCartButton.click();
    }

    async expectOpenTabs(count: number): Promise<void> {
        await expect.poll(() => this.page.context().pages().length, { message: 'open tabs'}).toBe(count);
    }

    async expectLoaded(slug: string): Promise<void> {
        await expect(this.page).toHaveURL(`/products/${slug}`);
    }
}